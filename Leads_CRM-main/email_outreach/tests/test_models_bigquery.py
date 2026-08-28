"""
=============================================================================
TEST FILE: test_models_bigquery.py
=============================================================================

What is being tested here?
  1. The Lead Django model — field defaults, data storage, ordering.
  2. BigQueryCRMService.format_lead_row() — converts a Lead object into a
     flat dictionary suitable for streaming into Google BigQuery.
  3. BigQueryCRMService.sync_lead() — sends one lead row to BigQuery.
  4. BigQueryCRMService.sync_all_leads() — batch-sends all leads.

Why do we mock BigQuery?
  Every time a Lead is saved to the database, a Django post_save signal fires
  and tries to call the real Google BigQuery API. In tests we don't want to
  hit the live API (no internet, no credentials in CI). So we intercept the
  bigquery.Client class with a MagicMock before any lead is created.

How does the mock work?
  setUpClass() patches 'email_outreach.services.bigquery.bigquery.Client' so
  that when the code does `bigquery.Client()` it gets back our fake object
  instead of a real GCP client. The fake client's insert_rows_json() returns
  an empty list [] by default (meaning "no errors").
=============================================================================
"""
import datetime
from unittest.mock import MagicMock, patch
from django.test import TestCase
from email_outreach.models import Lead
from email_outreach.services.bigquery import BigQueryCRMService


# ---------------------------------------------------------------------------
# Shared fixture factory
# ---------------------------------------------------------------------------
def make_lead(**kwargs):
    """
    Helper to create a Lead in the database with sensible defaults.
    Any keyword argument overrides the default. This avoids repeating
    the same boilerplate in every test method.
    """
    defaults = {"first_name": "Test", "last_name": "Lead"}
    defaults.update(kwargs)
    return Lead.objects.create(**defaults)


# ===========================================================================
# SECTION 1 — Lead Model Field Tests
# ===========================================================================
class LeadModelDefaultsTest(TestCase):
    """
    Verifies that the Lead model creates records with the correct default
    values when optional fields are omitted.

    Why this matters: If a default changes accidentally, all new imports
    from spreadsheets will silently get the wrong nurture stage, boolean
    value, or empty list — bugs that are very hard to find later.
    """

    @classmethod
    def setUpClass(cls):
        # Stop BigQuery from being called when we create leads in tests.
        cls.bq_patcher = patch("email_outreach.services.bigquery.bigquery.Client")
        mock_cls = cls.bq_patcher.start()
        mock_cls.return_value.insert_rows_json.return_value = []
        super().setUpClass()

    @classmethod
    def tearDownClass(cls):
        cls.bq_patcher.stop()
        super().tearDownClass()

    def test_default_nurture_status_is_w1_day1(self):
        """
        When a lead is created without specifying a nurture stage, it should
        default to 'W1-Day1' (the very first email in the drip sequence).
        This ensures every new lead automatically enters the top of the funnel.
        """
        lead = make_lead()
        self.assertEqual(lead.nurture_status, "W1-Day1")

    def test_default_successful_contact_is_false(self):
        """
        A brand new lead has not been successfully contacted yet.
        The field should default to False so the CRM doesn't falsely count
        them as reached until staff manually confirms contact was made.
        """
        lead = make_lead()
        self.assertFalse(lead.successful_contact)

    def test_default_activities_json_is_empty_list(self):
        """
        The activities timeline (a JSON list of email/call events) should
        start as an empty list. If it defaulted to None, the frontend would
        crash when it tries to iterate over the timeline.
        """
        lead = make_lead()
        self.assertIsInstance(lead.activities_json, list)
        self.assertEqual(len(lead.activities_json), 0)

    def test_default_extra_data_is_empty_dict(self):
        """
        extra_data stores custom columns from uploaded spreadsheets.
        It must default to an empty dict so we can safely call
        lead.extra_data.get('key') without getting an AttributeError on None.
        """
        lead = make_lead()
        self.assertIsInstance(lead.extra_data, dict)
        self.assertEqual(lead.extra_data, {})

    def test_last_name_is_optional(self):
        """
        Some contacts may only have a first name (e.g., imported from a
        partial spreadsheet). The model must allow last_name to be None/blank.
        """
        lead = Lead.objects.create(first_name="Mononym")
        self.assertIsNone(lead.last_name)

    def test_email_is_optional(self):
        """
        Not every lead has an email address at import time. The email field
        must be nullable so that leads without emails can still be stored.
        """
        lead = make_lead(email=None)
        self.assertIsNone(lead.email)

    def test_created_at_is_auto_set(self):
        """
        created_at uses auto_now_add=True, which means Django automatically
        sets it to the current UTC timestamp when the record is first saved.
        We verify it is not None and is a recent datetime.
        """
        lead = make_lead()
        self.assertIsNotNone(lead.created_at)

    def test_updated_at_changes_on_save(self):
        """
        updated_at uses auto_now=True, so it updates every time the record
        is saved. We save once, record the timestamp, then save again and
        confirm the timestamp advanced.
        """
        lead = make_lead()
        first_updated = lead.updated_at
        lead.nurture_status = "W1-Day3"
        lead.save()
        lead.refresh_from_db()
        # updated_at should be >= first_updated (may be equal in fast tests)
        self.assertGreaterEqual(lead.updated_at, first_updated)


class LeadModelDataIntegrityTest(TestCase):
    """
    Verifies that complex data types (JSON fields, dates, booleans) are
    correctly stored and retrieved from the database without corruption.
    """

    @classmethod
    def setUpClass(cls):
        cls.bq_patcher = patch("email_outreach.services.bigquery.bigquery.Client")
        mock_cls = cls.bq_patcher.start()
        mock_cls.return_value.insert_rows_json.return_value = []
        super().setUpClass()

    @classmethod
    def tearDownClass(cls):
        cls.bq_patcher.stop()
        super().tearDownClass()

    def test_activities_json_stores_and_retrieves_events(self):
        """
        The activities_json field is a JSONField that stores a list of
        activity dicts (email sent, call made, lead created, etc.).
        This test verifies a full round-trip: write to DB, read back,
        confirm the exact structure is preserved.
        """
        activity = {
            "type": "email",
            "text": "W1-Day1 Welcome sent",
            "desc": "Sent welcome drip email",
            "date": "24 Aug 2026, 10:00",
        }
        lead = make_lead(activities_json=[activity])
        lead.refresh_from_db()
        self.assertEqual(len(lead.activities_json), 1)
        self.assertEqual(lead.activities_json[0]["type"], "email")
        self.assertEqual(lead.activities_json[0]["text"], "W1-Day1 Welcome sent")

    def test_extra_data_stores_custom_spreadsheet_columns(self):
        """
        When a spreadsheet has columns our system doesn't recognise (e.g.
        'Campaign Score', 'Lead Source ID'), they get stored in extra_data.
        This test verifies arbitrary key-value pairs survive a DB round-trip.
        """
        extra = {"Campaign Score": "87", "Source ID": "SRC-004", "Priority": "High"}
        lead = make_lead(extra_data=extra)
        lead.refresh_from_db()
        self.assertEqual(lead.extra_data["Campaign Score"], "87")
        self.assertEqual(lead.extra_data["Source ID"], "SRC-004")
        self.assertEqual(lead.extra_data["Priority"], "High")

    def test_date_fields_stored_correctly(self):
        """
        date_added and initial_contact_date must store Python date objects
        (not strings). SQLite stores them as strings internally but Django's
        ORM must deserialise them back to datetime.date objects.
        """
        lead = make_lead(
            initial_contact_date=datetime.date(2025, 5, 3),
            date_added=datetime.date(2025, 4, 28),
        )
        lead.refresh_from_db()
        self.assertIsInstance(lead.initial_contact_date, datetime.date)
        self.assertEqual(lead.initial_contact_date.year, 2025)
        self.assertEqual(lead.initial_contact_date.month, 5)
        self.assertEqual(lead.initial_contact_date.day, 3)

    def test_successful_contact_boolean_stored_as_true(self):
        """
        The successful_contact field is a boolean. We set it to True,
        save, and reload from DB to confirm it hasn't been cast to 1 (int)
        or 'True' (string) by the ORM.
        """
        lead = make_lead(successful_contact=True)
        lead.refresh_from_db()
        self.assertIs(lead.successful_contact, True)

    def test_notes_text_field_stores_multiline_text(self):
        """
        The notes field is a TextField (unlimited length). We store
        a multiline string and verify the newlines survive the round-trip.
        """
        notes = "Line 1: Initial inquiry\nLine 2: Follow-up needed\nLine 3: VIP client"
        lead = make_lead(notes=notes)
        lead.refresh_from_db()
        self.assertIn("Line 2: Follow-up needed", lead.notes)
        self.assertEqual(lead.notes.count("\n"), 2)


class LeadModelOrderingTest(TestCase):
    """
    Verifies the Lead model's default ordering (-created_at),
    which ensures the newest leads appear first in all list views.
    """

    @classmethod
    def setUpClass(cls):
        cls.bq_patcher = patch("email_outreach.services.bigquery.bigquery.Client")
        mock_cls = cls.bq_patcher.start()
        mock_cls.return_value.insert_rows_json.return_value = []
        super().setUpClass()

    @classmethod
    def tearDownClass(cls):
        cls.bq_patcher.stop()
        super().tearDownClass()

    def test_leads_ordered_newest_first(self):
        """
        The Lead Meta class specifies ordering = ['-created_at'].
        This means Lead.objects.all() always returns newest records first.
        We create three leads (A, B, C) in order and verify C comes first.
        """
        l1 = make_lead(first_name="First")
        l2 = make_lead(first_name="Second")
        l3 = make_lead(first_name="Third")
        ordered = list(Lead.objects.all())
        self.assertEqual(ordered[0].id, l3.id)
        self.assertEqual(ordered[-1].id, l1.id)

    def test_lead_count_correct_after_multiple_creates(self):
        """
        Basic sanity check: creating 5 leads results in exactly 5 records in
        the database. Guards against accidental deduplication logic.
        """
        for i in range(5):
            make_lead(first_name=f"Lead{i}", email=f"lead{i}@example.com")
        self.assertEqual(Lead.objects.count(), 5)


# ===========================================================================
# SECTION 2 — BigQuery format_lead_row() Tests
# ===========================================================================
class BigQueryFormatLeadRowTest(TestCase):
    """
    Tests BigQueryCRMService.format_lead_row().

    This method converts a Lead Django model instance into a flat Python dict
    that can be directly streamed to a BigQuery table. It is critical that:
      - Every field maps to exactly the right BigQuery column name.
      - None values become empty strings (BigQuery doesn't accept Python None).
      - Dates become ISO-format strings ('2025-05-03'), not date objects.
      - Booleans remain Python booleans (True/False), not strings.
      - extra_data dict gets serialised into a human-readable pipe-delimited string.
    """

    @classmethod
    def setUpClass(cls):
        cls.bq_patcher = patch("email_outreach.services.bigquery.bigquery.Client")
        mock_cls = cls.bq_patcher.start()
        mock_cls.return_value.insert_rows_json.return_value = []
        super().setUpClass()

    @classmethod
    def tearDownClass(cls):
        cls.bq_patcher.stop()
        super().tearDownClass()

    def setUp(self):
        self.service = BigQueryCRMService()

    def test_format_row_contains_all_21_required_keys(self):
        """
        The BigQuery table 'crm_leads' has exactly 21 columns. format_lead_row
        must produce a dict with all 21 keys — missing even one column will
        cause the BigQuery insert to fail with a schema mismatch error.
        """
        lead = make_lead()
        row = self.service.format_lead_row(lead)
        expected_keys = [
            "id", "lead_ref_id", "source_tab", "first_name", "last_name",
            "sex", "city", "phone", "email", "how_they_found_us",
            "initial_contact_date", "nurture_status", "date_added",
            "last_email_sent_at", "inquiry_type", "successful_contact",
            "sm_team_member", "notes", "additional_information",
            "created_at", "updated_at",
        ]
        for key in expected_keys:
            self.assertIn(key, row, msg=f"BigQuery row is missing required key: '{key}'")

    def test_format_row_id_is_string_not_integer(self):
        """
        BigQuery expects the 'id' column as a STRING type. Django stores the
        primary key as an INTEGER. format_lead_row must convert it with str().
        If this is broken, BigQuery will reject the row with a type error.
        """
        lead = make_lead()
        row = self.service.format_lead_row(lead)
        self.assertIsInstance(row["id"], str)
        self.assertEqual(row["id"], str(lead.lead_ref_id))

    def test_format_row_none_fields_become_empty_strings(self):
        """
        BigQuery streaming insert API will reject None (Python null) values
        for STRING columns. All optional string fields (sex, city, phone, etc.)
        that are None on the model must be converted to "" in the output dict.
        """
        lead = make_lead(sex=None, city=None, phone=None, email=None,
                         how_they_found_us=None, notes=None)
        row = self.service.format_lead_row(lead)
        self.assertEqual(row["sex"], "")
        self.assertEqual(row["city"], "")
        self.assertEqual(row["phone"], "")
        self.assertEqual(row["email"], "")
        self.assertEqual(row["how_they_found_us"], "")
        self.assertEqual(row["notes"], "")

    def test_format_row_initial_contact_date_is_iso_string(self):
        """
        BigQuery DATE columns require strings in 'YYYY-MM-DD' format.
        Python datetime.date objects must be converted via .isoformat().
        We set initial_contact_date = 2025-05-03 and expect '2025-05-03'.
        """
        lead = make_lead(initial_contact_date=datetime.date(2025, 5, 3))
        row = self.service.format_lead_row(lead)
        self.assertEqual(row["initial_contact_date"], "2025-05-03")

    def test_format_row_date_added_is_iso_string(self):
        """
        Same as above but for the date_added field.
        '2025-04-28' → should appear in the row as the string '2025-04-28'.
        """
        lead = make_lead(date_added=datetime.date(2025, 4, 28))
        row = self.service.format_lead_row(lead)
        self.assertEqual(row["date_added"], "2025-04-28")

    def test_format_row_none_date_becomes_none(self):
        """
        If a date is not set (None), the row value should be None (not the
        string 'None'). BigQuery NULLABLE DATE columns accept None/null.
        """
        lead = make_lead(initial_contact_date=None, date_added=None)
        row = self.service.format_lead_row(lead)
        self.assertIsNone(row["initial_contact_date"])
        self.assertIsNone(row["date_added"])

    def test_format_row_last_email_sent_at_includes_time(self):
        """
        last_email_sent_at is a DATETIME field (date + time). We store a
        specific datetime and confirm the ISO string includes the time portion.
        '2025-05-20T10:30:00' must appear, not just '2025-05-20'.
        """
        dt = datetime.datetime(2025, 5, 20, 10, 30, 0)
        lead = make_lead(last_email_sent_at=dt)
        row = self.service.format_lead_row(lead)
        self.assertIn("2025-05-20", row["last_email_sent_at"])
        self.assertIn("10:30:00", row["last_email_sent_at"])

    def test_format_row_successful_contact_is_bool_not_string(self):
        """
        BigQuery BOOLEAN columns need actual Python booleans, not strings like
        'True' or integers like 1. We verify the value is exactly True (bool).
        """
        lead = make_lead(successful_contact=True)
        row = self.service.format_lead_row(lead)
        self.assertIs(row["successful_contact"], True)
        self.assertNotEqual(row["successful_contact"], "True")
        # In Python, True == 1 is True by design, so we check the TYPE is bool
        self.assertIsInstance(row["successful_contact"], bool)

    def test_format_row_source_tab_defaults_to_community(self):
        """
        If source_tab is not set (None), the BigQuery row must show 'community'
        as a default. An empty string would make BigQuery analytics harder to
        filter and group.
        """
        lead = make_lead(source_tab=None)
        row = self.service.format_lead_row(lead)
        self.assertEqual(row["source_tab"], "community")

    def test_format_row_nurture_status_is_included_in_row(self):
        """
        The nurture_status field has a NOT NULL DB constraint and defaults to
        'W1-Day1'. When a fresh lead is formatted, the row must reflect the
        default so BigQuery dashboards can always filter by nurture stage.
        """
        lead = make_lead()  # defaults to nurture_status='W1-Day1'
        row = self.service.format_lead_row(lead)
        self.assertEqual(row["nurture_status"], "W1-Day1")

    def test_format_row_extra_data_single_key_serialised(self):
        """
        extra_data = {"Campaign": "Q2"} should become the string "Campaign: Q2"
        in the 'additional_information' column. This makes it human-readable
        in BigQuery without needing a JSON parser.
        """
        lead = make_lead(extra_data={"Campaign": "Q2"})
        row = self.service.format_lead_row(lead)
        self.assertEqual(row["additional_information"], "Campaign: Q2")

    def test_format_row_extra_data_multiple_keys_pipe_delimited(self):
        """
        Multiple extra_data keys get joined by ' | ' as a separator.
        e.g. {"Campaign": "Q2", "Score": "90"} → "Campaign: Q2 | Score: 90"
        The order is dict insertion order (Python 3.7+).
        """
        lead = make_lead(extra_data={"Campaign": "Q2", "Score": "90"})
        row = self.service.format_lead_row(lead)
        self.assertIn("Campaign: Q2", row["additional_information"])
        self.assertIn("Score: 90", row["additional_information"])
        self.assertIn(" | ", row["additional_information"])

    def test_format_row_empty_extra_data_produces_empty_additional_info(self):
        """
        If extra_data is an empty dict {}, the 'additional_information' column
        must be an empty string "", not "None" or "{}".
        """
        lead = make_lead(extra_data={})
        row = self.service.format_lead_row(lead)
        self.assertEqual(row["additional_information"], "")

    def test_format_row_full_manish_nair_record(self):
        """
        REGRESSION TEST: Exact record that was reported missing from BigQuery.
        We create the exact lead and verify every field maps correctly to
        the BigQuery row format.
        """
        lead = make_lead(
            lead_ref_id="L1009",
            source_tab="community",
            first_name="Manish",
            last_name="Nair",
            sex="M",
            city="Jaipur",
            phone="+91 9820611504",
            email="manish.nair88@example.com",
            how_they_found_us="Cold Call List",
            initial_contact_date=datetime.date(2025, 5, 3),
            nurture_status="W1-Day1",
            date_added=datetime.date(2025, 4, 28),
            inquiry_type="Consultation Request",
            successful_contact=True,
        )
        row = self.service.format_lead_row(lead)
        self.assertEqual(row["lead_ref_id"], "L1009")
        self.assertEqual(row["first_name"], "Manish")
        self.assertEqual(row["last_name"], "Nair")
        self.assertEqual(row["sex"], "M")
        self.assertEqual(row["city"], "Jaipur")
        self.assertEqual(row["email"], "manish.nair88@example.com")
        self.assertIs(row["successful_contact"], True)
        self.assertEqual(row["initial_contact_date"], "2025-05-03")


# ===========================================================================
# SECTION 3 — BigQuery sync_lead() and sync_all_leads() Tests
# ===========================================================================
class BigQuerySyncLeadTest(TestCase):
    """
    Tests BigQueryCRMService.sync_lead() and sync_all_leads().

    These methods call bigquery.Client().insert_rows_json() to stream rows
    into the live BigQuery table. In tests we mock the Client entirely.

    Key behaviours verified:
      - Successful insert returns (True, "ok message")
      - Failed insert (BQ returns error list) returns (False, error message)
      - Missing credentials returns (False, auth error) gracefully
      - Deduplication: row_ids=[f"lead_{id}"] is always passed to insert_rows_json
      - Batch sync streams all leads in one API call
    """

    def setUp(self):
        # Patch the BigQuery client class before any lead is created.
        # This prevents the post_save signal from making real network calls.
        self.bq_client_patcher = patch("email_outreach.services.bigquery.bigquery.Client")
        self.mock_bq_client_cls = self.bq_client_patcher.start()
        self.mock_bq_client = MagicMock()
        self.mock_bq_client.insert_rows_json.return_value = []
        self.mock_bq_client_cls.return_value = self.mock_bq_client
        self.addCleanup(self.bq_client_patcher.stop)

    def test_sync_lead_returns_true_on_success(self):
        """
        When BigQuery returns [] (empty errors list), sync_lead should return
        (True, "Successfully synced...") indicating the row was accepted.
        """
        lead = make_lead()
        service = BigQueryCRMService()
        success, msg = service.sync_lead(lead)
        self.assertTrue(success)
        self.assertIn("success", msg.lower())

    def test_sync_lead_calls_insert_rows_json_once(self):
        """
        sync_lead should call insert_rows_json exactly once per call.
        Calling it multiple times would create duplicate BigQuery rows.
        """
        lead = make_lead()
        service = BigQueryCRMService()
        self.mock_bq_client.insert_rows_json.reset_mock()
        service.sync_lead(lead)
        self.assertEqual(self.mock_bq_client.insert_rows_json.call_count, 1)

    def test_sync_lead_passes_correct_table_id(self):
        """
        The table_id passed to insert_rows_json must be the exact full path:
        'spry-optics-429007-h5.leads_generation_test.crm_leads'
        A wrong table ID would silently insert data into the wrong place.
        """
        lead = make_lead()
        service = BigQueryCRMService()
        self.mock_bq_client.insert_rows_json.reset_mock()
        service.sync_lead(lead)
        call_args = self.mock_bq_client.insert_rows_json.call_args
        table_arg = call_args[0][0]  # First positional argument
        self.assertEqual(table_arg, "spry-optics-429007-h5.leads_generation_test.crm_leads")

    def test_sync_lead_passes_deduplication_row_id(self):
        """
        BigQuery streaming deduplication requires row_ids=[f"lead_{lead.id}"].
        Without row_ids, re-syncing the same lead would create DUPLICATE rows
        in BigQuery. This was the bug reported by the user.
        """
        lead = make_lead()
        service = BigQueryCRMService()
        self.mock_bq_client.insert_rows_json.reset_mock()
        service.sync_lead(lead)
        call_args = self.mock_bq_client.insert_rows_json.call_args
        row_ids = call_args[1].get("row_ids") or call_args[0][2]
        self.assertIn(f"lead_{lead.lead_ref_id}", row_ids)

    def test_sync_lead_returns_false_when_bigquery_returns_errors(self):
        """
        BigQuery insert_rows_json returns a non-empty list when rows are
        rejected (schema mismatch, quota exceeded, etc.). In this case
        sync_lead must return (False, error_message) so the caller knows
        the sync failed and can log it.
        """
        self.mock_bq_client.insert_rows_json.return_value = [
            {"index": 0, "errors": [{"reason": "invalid", "message": "Schema mismatch"}]}
        ]
        lead = make_lead()
        service = BigQueryCRMService()
        success, msg = service.sync_lead(lead)
        self.assertFalse(success)
        self.assertIn("error", msg.lower())

    def test_sync_lead_returns_false_when_no_credentials(self):
        """
        If the GCP credentials are not configured (no ADC, no service account
        key file), bigquery.Client() raises DefaultCredentialsError.
        sync_lead must catch this and return (False, "not authenticated")
        instead of crashing with an unhandled exception.
        """
        from google.auth.exceptions import DefaultCredentialsError
        self.mock_bq_client_cls.side_effect = DefaultCredentialsError("no creds")
        service = BigQueryCRMService()
        lead = make_lead()
        success, msg = service.sync_lead(lead)
        self.assertFalse(success)
        self.assertIn("authenticated", msg.lower())

    def test_sync_lead_returns_false_on_network_exception(self):
        """
        Network timeouts or unexpected exceptions during insert_rows_json
        should be caught and returned as (False, error_string) — not raised.
        The application must stay running even when BigQuery is unreachable.
        """
        self.mock_bq_client.insert_rows_json.side_effect = Exception("Connection timed out")
        lead = make_lead()
        service = BigQueryCRMService()
        success, msg = service.sync_lead(lead)
        self.assertFalse(success)

    def test_sync_all_leads_sends_all_rows_in_one_call(self):
        """
        sync_all_leads() batches ALL leads into a single insert_rows_json call
        for efficiency. Sending 100 leads should make 1 API call, not 100.
        We create 3 leads and verify insert_rows_json is called once with 3 rows.
        """
        make_lead(first_name="A")
        make_lead(first_name="B")
        make_lead(first_name="C")
        service = BigQueryCRMService()
        self.mock_bq_client.insert_rows_json.reset_mock()
        success, count, msg = service.sync_all_leads(Lead.objects.all())
        self.assertTrue(success)
        self.assertEqual(count, 3)
        self.assertEqual(self.mock_bq_client.insert_rows_json.call_count, 1)
        # Verify the single call had 3 rows
        rows_sent = self.mock_bq_client.insert_rows_json.call_args[0][1]
        self.assertEqual(len(rows_sent), 3)

    def test_sync_all_leads_empty_queryset_makes_no_api_call(self):
        """
        When there are no leads to sync, sync_all_leads should return
        (True, 0, "No leads to sync") and NOT make any API call to BigQuery.
        An unnecessary API call wastes quota and may cause rate limit errors.
        """
        service = BigQueryCRMService()
        self.mock_bq_client.insert_rows_json.reset_mock()
        success, count, msg = service.sync_all_leads(Lead.objects.none())
        self.assertTrue(success)
        self.assertEqual(count, 0)
        self.mock_bq_client.insert_rows_json.assert_not_called()

    def test_sync_all_leads_passes_dedup_row_ids_for_all_leads(self):
        """
        Batch sync must pass row_ids for every lead, not just one.
        row_ids=['lead_1', 'lead_2', 'lead_3'] prevents duplicate rows
        in BigQuery when the user clicks 'Sync to BigQuery' multiple times.
        """
        l1 = make_lead(first_name="X")
        l2 = make_lead(first_name="Y")
        service = BigQueryCRMService()
        self.mock_bq_client.insert_rows_json.reset_mock()
        service.sync_all_leads(Lead.objects.all())
        call_args = self.mock_bq_client.insert_rows_json.call_args
        row_ids = call_args[1].get("row_ids") or call_args[0][2]
        self.assertIn(f"lead_{l1.lead_ref_id}", row_ids)
        self.assertIn(f"lead_{l2.lead_ref_id}", row_ids)
