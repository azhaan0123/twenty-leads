"""
=============================================================================
TEST FILE: test_helpers_signals.py
=============================================================================

What is being tested here?

SECTION 1: parse_csv_date()
  Parses date strings from spreadsheet cells into Python datetime.date objects.
  Spreadsheets export dates in many formats depending on locale and software.
  We test every format the parser supports and confirm edge cases return None.

SECTION 2: parse_csv_datetime()
  Same as above but for datetime columns (date + time), like "last_email_sent_at".
  A date-only string must be treated as midnight of that day.

SECTION 3: parse_csv_bool()
  Parses "Yes"/"No", "true"/"false", "1"/"0" strings into Python booleans.
  Used for the "Successful Contact?" column in uploaded spreadsheets.

SECTION 4: Django post_save Signal Tests
  Every time a Lead is saved, a Django signal automatically tries to stream
  the lead to BigQuery. These tests verify the signal:
    - Actually fires on create and update
    - Passes the correct lead instance to the BQ service
    - NEVER crashes lead creation even when BigQuery is unavailable
=============================================================================
"""
import datetime
from unittest.mock import patch, MagicMock, call
from django.test import TestCase
from email_outreach.models import Lead
from email_outreach.utils import parse_csv_date, parse_csv_datetime, parse_csv_bool


# ---------------------------------------------------------------------------
# SECTION 1 — parse_csv_date() Tests
# ---------------------------------------------------------------------------
class ParseCsvDateTest(TestCase):
    """
    Tests for the parse_csv_date() function defined in views.py.

    This function is called for every cell in the 'Initial Contact Date' and
    'Date Added' columns when importing a spreadsheet. Different spreadsheet
    programs export dates differently:
      - Excel on Windows: 'MM/DD/YYYY'
      - Google Sheets: 'YYYY-MM-DD'
      - Indian locale exports: 'DD-MM-YYYY' style
      - LibreOffice: 'D Mon YYYY' (e.g. '3 May 2025')

    All of these must parse to the same Python datetime.date object.
    An unparseable value must return None (not raise an exception).
    """

    def test_iso_format_yyyy_mm_dd_standard(self):
        """
        'YYYY-MM-DD' is the ISO standard and most common export from Google
        Sheets, Django REST API, and Python. This MUST always parse correctly.
        '2025-05-03' → datetime.date(2025, 5, 3)
        """
        result = parse_csv_date("2025-05-03")
        self.assertEqual(result, datetime.date(2025, 5, 3))

    def test_iso_format_with_trailing_whitespace(self):
        """
        Spreadsheet cells often have accidental leading/trailing spaces.
        '  2025-05-03  ' must parse the same as '2025-05-03'.
        The parser strips whitespace before processing.
        """
        result = parse_csv_date("  2025-05-03  ")
        self.assertEqual(result, datetime.date(2025, 5, 3))

    def test_mm_dd_yyyy_slash_us_format(self):
        """
        MM/DD/YYYY is the standard format for US-locale Excel exports.
        '05/20/2025' should parse as May 20, 2025.
        This is critical since many CRM tools export in US format.
        """
        result = parse_csv_date("05/20/2025")
        self.assertEqual(result, datetime.date(2025, 5, 20))

    def test_mm_dd_yyyy_dash_us_format(self):
        """
        MM-DD-YYYY is another US format variant using dashes instead of slashes.
        '04-28-2025' should parse as April 28, 2025.
        """
        result = parse_csv_date("04-28-2025")
        self.assertEqual(result, datetime.date(2025, 4, 28))

    def test_yyyy_slash_mm_slash_dd(self):
        """
        YYYY/MM/DD is common in some Asian locale exports.
        '2025/05/03' should parse as May 3, 2025.
        """
        result = parse_csv_date("2025/05/03")
        self.assertEqual(result, datetime.date(2025, 5, 3))

    def test_date_with_full_datetime_suffix_parses_date_only(self):
        """
        Some cells contain full datetime strings like '2025-05-03 00:00:00'.
        The parser should extract just the date portion: May 3, 2025.
        """
        result = parse_csv_date("2025-05-03 00:00:00")
        self.assertEqual(result, datetime.date(2025, 5, 3))

    def test_none_input_returns_none(self):
        """
        If the spreadsheet cell is blank, Python reads it as None.
        parse_csv_date(None) must return None, not raise a TypeError.
        """
        self.assertIsNone(parse_csv_date(None))

    def test_empty_string_returns_none(self):
        """
        An empty string '' represents an empty spreadsheet cell.
        parse_csv_date('') must return None without raising an exception.
        """
        self.assertIsNone(parse_csv_date(""))

    def test_whitespace_only_returns_none(self):
        """
        A cell containing only spaces is effectively empty.
        parse_csv_date('   ') must return None.
        """
        self.assertIsNone(parse_csv_date("   "))

    def test_gibberish_text_returns_none(self):
        """
        If the date column contains non-date text (e.g. 'TBD', 'N/A'),
        parse_csv_date must return None gracefully instead of crashing.
        """
        self.assertIsNone(parse_csv_date("not-a-date"))
        self.assertIsNone(parse_csv_date("TBD"))
        self.assertIsNone(parse_csv_date("N/A"))

    def test_integer_like_string_returns_none(self):
        """
        Excel stores dates internally as serial integers (e.g. 45016 for
        a date in 2023). Our parser does not support Excel serial numbers,
        so it should return None rather than attempt to parse '45016'.
        """
        self.assertIsNone(parse_csv_date("45016"))

    def test_result_is_date_not_datetime(self):
        """
        The function must return datetime.date, not datetime.datetime.
        Django's DateField stores date objects; accidentally storing a datetime
        object can cause comparison issues in queries and API output.
        """
        result = parse_csv_date("2025-05-03")
        self.assertIsInstance(result, datetime.date)
        self.assertNotIsInstance(result, datetime.datetime)


# ---------------------------------------------------------------------------
# SECTION 2 — parse_csv_datetime() Tests
# ---------------------------------------------------------------------------
class ParseCsvDatetimeTest(TestCase):
    """
    Tests for parse_csv_datetime(), used for the 'Last Email Sent At' column.

    Unlike dates, datetime values include hours and minutes. When BigQuery
    receives this value, it's stored as a DATETIME and used to calculate
    how many days since the last email was sent.
    """

    def test_iso_datetime_with_seconds(self):
        """
        Full ISO format 'YYYY-MM-DD HH:MM:SS' is the most precise format.
        '2025-05-20 10:30:00' → datetime.datetime(2025, 5, 20, 10, 30, 0)
        """
        result = parse_csv_datetime("2025-05-20 10:30:00")
        self.assertEqual(result, datetime.datetime(2025, 5, 20, 10, 30, 0))

    def test_date_only_string_returns_midnight_datetime(self):
        """
        If only a date is in the Last Email Sent At column (no time),
        parse_csv_datetime should return midnight (00:00:00) of that date.
        This avoids None when we know the email was sent on that day.
        """
        result = parse_csv_datetime("2025-05-20")
        self.assertIsNotNone(result)
        self.assertEqual(result.date(), datetime.date(2025, 5, 20))
        self.assertEqual(result.time(), datetime.time(0, 0, 0))

    def test_iso_datetime_with_minutes_only(self):
        """
        'YYYY-MM-DD HH:MM' format (without seconds) is common in some tools.
        '2025-05-20 14:30' → datetime.datetime(2025, 5, 20, 14, 30)
        """
        result = parse_csv_datetime("2025-05-20 14:30")
        self.assertIsNotNone(result)
        self.assertEqual(result.year, 2025)
        self.assertEqual(result.hour, 14)

    def test_none_input_returns_none(self):
        """
        None input (blank cell) must return None, not raise TypeError.
        'Last Email Sent At' is optional and many leads will have None here.
        """
        self.assertIsNone(parse_csv_datetime(None))

    def test_empty_string_returns_none(self):
        """
        Empty string must return None. Guards against '' being stored as an
        invalid datetime in the database.
        """
        self.assertIsNone(parse_csv_datetime(""))

    def test_gibberish_returns_none(self):
        """
        Non-date text must return None without raising an exception.
        A bad value in a datetime column should simply be skipped.
        """
        self.assertIsNone(parse_csv_datetime("never"))
        self.assertIsNone(parse_csv_datetime("2025-13-45"))  # invalid month/day

    def test_result_is_datetime_object(self):
        """
        parse_csv_datetime must return a datetime.datetime instance,
        not a string or a date-only object.
        """
        result = parse_csv_datetime("2025-05-20 10:30:00")
        self.assertIsInstance(result, datetime.datetime)


# ---------------------------------------------------------------------------
# SECTION 3 — parse_csv_bool() Tests
# ---------------------------------------------------------------------------
class ParseCsvBoolTest(TestCase):
    """
    Tests for parse_csv_bool(), used to parse the 'Successful Contact?' column.

    Spreadsheets represent booleans in many ways:
      - Excel checkboxes export as 'TRUE' / 'FALSE'
      - Google Forms: 'Yes' / 'No'
      - Manual CSV exports: '1' / '0' or 'y' / 'n'

    All truthy variants must return exactly True (Python bool).
    All falsy variants must return exactly False.
    None and empty strings must return False (safe default).
    """

    def test_yes_title_case_returns_true(self):
        """'Yes' is the most common way users type 'yes' in English forms."""
        self.assertIs(parse_csv_bool("Yes"), True)

    def test_yes_lowercase_returns_true(self):
        """'yes' lowercase must also be treated as True."""
        self.assertIs(parse_csv_bool("yes"), True)

    def test_yes_uppercase_returns_true(self):
        """'YES' all-caps (e.g. from certain CRM exports) must be True."""
        self.assertIs(parse_csv_bool("YES"), True)

    def test_true_string_returns_true(self):
        """'true' is what Excel exports for TRUE checkbox values."""
        self.assertIs(parse_csv_bool("true"), True)

    def test_true_title_case_returns_true(self):
        """'True' matches Python's own str(True) output."""
        self.assertIs(parse_csv_bool("True"), True)

    def test_one_string_returns_true(self):
        """'1' is the numeric encoding of True used in many database exports."""
        self.assertIs(parse_csv_bool("1"), True)

    def test_y_single_char_returns_true(self):
        """'y' is a common shorthand in manual spreadsheets."""
        self.assertIs(parse_csv_bool("y"), True)

    def test_t_single_char_returns_true(self):
        """'t' (for 'true') is another shorthand accepted."""
        self.assertIs(parse_csv_bool("t"), True)

    def test_no_returns_false(self):
        """'No' is the counterpart of 'Yes' and must return False."""
        self.assertIs(parse_csv_bool("No"), False)

    def test_no_uppercase_returns_false(self):
        """'NO' must also return False."""
        self.assertIs(parse_csv_bool("NO"), False)

    def test_false_string_returns_false(self):
        """'false' is Excel's export for unchecked checkboxes."""
        self.assertIs(parse_csv_bool("false"), False)

    def test_zero_string_returns_false(self):
        """'0' is the numeric encoding of False."""
        self.assertIs(parse_csv_bool("0"), False)

    def test_none_returns_false(self):
        """
        None (blank cell) must return False.
        An empty 'Successful Contact?' cell means 'not yet contacted'.
        """
        self.assertIs(parse_csv_bool(None), False)

    def test_empty_string_returns_false(self):
        """
        Empty string (blank cell) must default to False.
        No contact attempt has been recorded.
        """
        self.assertIs(parse_csv_bool(""), False)

    def test_result_type_is_bool(self):
        """
        The returned value must be an actual Python bool (True or False),
        not an integer (1 or 0) or string. Django BooleanField is strict
        about receiving Python booleans in tests.
        """
        self.assertIsInstance(parse_csv_bool("Yes"), bool)
        self.assertIsInstance(parse_csv_bool("No"), bool)


# ---------------------------------------------------------------------------
# SECTION 4 — Django post_save Signal Tests
# ---------------------------------------------------------------------------
class SignalBigQuerySyncTest(TestCase):
    """
    Tests for the post_save signal in email_outreach/signals.py.

    When a Lead is saved (created or updated), Django fires the post_save
    signal. Our signal handler calls bq_service.sync_lead(lead) to stream
    the lead to BigQuery in real-time.

    We test:
      1. Signal fires on Lead create
      2. Signal fires on Lead update (save after modify)
      3. Signal passes the exact correct lead instance
      4. A BigQuery auth failure never prevents the lead from being saved
      5. A BigQuery exception (network error) never crashes lead creation
    """

    def test_signal_fires_exactly_once_on_lead_create(self):
        """
        When Lead.objects.create() is called, Django fires the post_save
        signal with created=True. Our handler calls bq_service.sync_lead()
        exactly once. We mock sync_lead and count how many times it was called.

        If it fires 0 times: real-time sync is broken.
        If it fires 2+ times: leads will be duplicated in BigQuery.
        """
        with patch("email_outreach.services.bigquery.BigQueryCRMService.sync_lead",
                   return_value=(True, "ok")) as mock_sync:
            Lead.objects.create(first_name="Signal", last_name="Test")
            self.assertEqual(mock_sync.call_count, 1)

    def test_signal_fires_on_lead_update(self):
        """
        When an existing lead's nurture_status is updated and saved, the
        post_save signal fires again. This ensures BigQuery is always kept
        in sync with the latest lead state in real-time.
        """
        with patch("email_outreach.services.bigquery.BigQueryCRMService.sync_lead",
                   return_value=(True, "ok")) as mock_sync:
            lead = Lead.objects.create(first_name="Update", last_name="Test")
            mock_sync.reset_mock()  # Clear the create call
            lead.nurture_status = "W1-Day3"
            lead.save()
            self.assertEqual(mock_sync.call_count, 1)  # Only one call for the update

    def test_signal_passes_correct_lead_instance(self):
        """
        The signal handler calls bq_service.sync_lead(instance) where
        'instance' is the just-saved Lead object. We verify that the Lead
        passed to sync_lead has the same primary key as the one we created.

        If the wrong instance is passed, BigQuery gets stale/wrong data.
        """
        with patch("email_outreach.services.bigquery.BigQueryCRMService.sync_lead",
                   return_value=(True, "ok")) as mock_sync:
            lead = Lead.objects.create(first_name="Instance", last_name="Check")
            passed_lead = mock_sync.call_args[0][0]
            self.assertEqual(passed_lead.id, lead.id)
            self.assertEqual(passed_lead.first_name, "Instance")

    def test_signal_failure_does_not_prevent_lead_creation(self):
        """
        CRITICAL SAFETY TEST: If BigQuery is temporarily unavailable or
        returns an auth error, the lead must STILL be saved to the local
        SQLite database. BigQuery is a secondary sync target — it must
        never block the primary CRM functionality.

        We simulate sync_lead returning (False, "Auth error") and verify
        the lead was still created in the DB.
        """
        with patch("email_outreach.services.bigquery.BigQueryCRMService.sync_lead",
                   return_value=(False, "BigQuery auth error")):
            lead = Lead.objects.create(first_name="Safe", last_name="Create")
            # Lead must exist in DB despite BQ failure
            self.assertIsNotNone(lead.id)
            self.assertTrue(Lead.objects.filter(id=lead.id).exists())

    def test_signal_exception_does_not_crash_lead_save(self):
        """
        CRITICAL SAFETY TEST: If sync_lead raises an unexpected exception
        (network timeout, import error, etc.), the lead.save() must still
        complete successfully. The signal handler uses try/except to swallow
        all exceptions from BigQuery.

        If this test fails, any BigQuery outage would make the entire CRM
        unusable — staff could not add or update leads at all.
        """
        with patch("email_outreach.services.bigquery.BigQueryCRMService.sync_lead",
                   side_effect=Exception("Simulated network timeout")):
            try:
                lead = Lead.objects.create(first_name="Exception", last_name="Safe")
                self.assertIsNotNone(lead.id)
            except Exception as e:
                self.fail(f"lead.save() raised an exception: {e} "
                          f"— BigQuery errors must never propagate to the caller")

    def test_signal_syncs_all_field_values_correctly(self):
        """
        End-to-end verification: when a fully-populated lead is created,
        the signal passes the lead with all its fields to sync_lead.
        We verify the lead passed contains the exact city and email we set.
        """
        with patch("email_outreach.services.bigquery.BigQueryCRMService.sync_lead",
                   return_value=(True, "ok")) as mock_sync:
            lead = Lead.objects.create(
                first_name="Priya",
                last_name="Sharma",
                city="Mumbai",
                email="priya@example.com",
                nurture_status="W1-Day7",
            )
            passed_lead = mock_sync.call_args[0][0]
            self.assertEqual(passed_lead.city, "Mumbai")
            self.assertEqual(passed_lead.email, "priya@example.com")
            self.assertEqual(passed_lead.nurture_status, "W1-Day7")
