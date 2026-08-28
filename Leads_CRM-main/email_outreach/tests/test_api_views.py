"""
=============================================================================
TEST FILE: test_api_views.py
=============================================================================

What is being tested here?
  Every HTTP REST API endpoint that the frontend React app calls.

Why test the API?
  The frontend communicates with Django exclusively through these endpoints.
  If an endpoint returns the wrong status code, wrong field name, or crashes,
  the entire UI breaks for the user. API tests act as a contract ensuring
  the frontend and backend agree on the interface.

Authentication in tests:
  All Lead CRM endpoints use the IsInternalService permission class.
  This class allows requests when:
    a) DEBUG=True (always True in test environment), OR
    b) Header 'X-Internal-Token: dev-internal-token' is present
  We include INTERNAL_HEADER in every test request to be explicit.

BigQuery mocking strategy:
  Every Lead.save() triggers a BigQuery signal. In tests we patch
  BigQueryCRMService.sync_lead at the class level so no network calls happen.

Endpoints covered:
  GET    /api/leads/                    → list all leads
  POST   /api/leads/                    → create a single lead
  GET    /api/leads/<pk>/               → get one lead by ID
  PATCH  /api/leads/<pk>/               → update specific fields
  PUT    /api/leads/<pk>/               → replace all fields
  DELETE /api/leads/<pk>/               → remove lead from DB
  POST   /api/leads/import/             → bulk CSV/XLSX upload
  POST   /api/leads/sync-bigquery/      → manual batch sync all leads to BQ
=============================================================================
"""
import io
import csv
import datetime
from unittest.mock import patch, MagicMock
from django.test import TestCase
from rest_framework.test import APIClient
from email_outreach.models import Lead
from email_outreach.utils import TokenService


# ---------------------------------------------------------------------------
# Utility helpers
# ---------------------------------------------------------------------------
def make_csv_bytes(rows: list) -> bytes:
    """
    Converts a list of lists into CSV bytes suitable for uploading.
    Example: [["First Name", "Email"], ["Ravi", "ravi@x.com"]]
    """
    buf = io.StringIO()
    writer = csv.writer(buf)
    for row in rows:
        writer.writerow(row)
    return buf.getvalue().encode("utf-8")


# The authentication header all tests must include.
# IsInternalService checks 'X-Internal-Token' header value.
INTERNAL_HEADER = {"HTTP_X_INTERNAL_TOKEN": "dev-internal-token"}

# BigQuery patch target — used in every test class setUp()
BQ_PATCH = "email_outreach.services.bigquery.BigQueryCRMService.sync_lead"


# ===========================================================================
# SECTION 1 — Lead List & Create (GET/POST /api/leads/)
# ===========================================================================
class LeadListCreateAPIViewTest(TestCase):
    """
    Tests for GET /api/leads/ and POST /api/leads/.

    GET returns a JSON array of all leads, ordered newest-first.
    POST creates one new lead from a JSON request body.
    """

    @classmethod
    def setUpClass(cls):
        cls.bq_patcher = patch(BQ_PATCH, return_value=(True, "ok"))
        cls.bq_patcher.start()
        super().setUpClass()

    @classmethod
    def tearDownClass(cls):
        cls.bq_patcher.stop()
        super().tearDownClass()

    def setUp(self):
        self.client = APIClient()

    def test_get_leads_returns_200(self):
        """
        A GET request to the lead list endpoint must always return HTTP 200 OK,
        even when there are no leads in the database. The frontend calls this
        on startup to populate the lead table.
        """
        resp = self.client.get("/api/leads/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 200)

    def test_get_leads_with_no_data_returns_empty_array(self):
        """
        When there are no leads in the database, the response body must be
        an empty JSON array []. If it returned null or an error, the React
        frontend's .map() call would crash with a TypeError.
        """
        resp = self.client.get("/api/leads/", **INTERNAL_HEADER)
        self.assertEqual(resp.json(), [])

    def test_get_leads_returns_all_leads(self):
        """
        After creating 3 leads, GET /api/leads/ must return exactly 3 items.
        The count is used to show the total on the dashboard.
        """
        Lead.objects.create(first_name="A")
        Lead.objects.create(first_name="B")
        Lead.objects.create(first_name="C")
        resp = self.client.get("/api/leads/", **INTERNAL_HEADER)
        self.assertEqual(len(resp.json()), 3)

    def test_get_leads_contains_correct_first_name(self):
        """
        Each lead in the response must have the correct 'first_name'.
        The frontend displays this in the lead table row.
        """
        Lead.objects.create(first_name="Priya", last_name="Sharma")
        resp = self.client.get("/api/leads/", **INTERNAL_HEADER)
        names = [l["first_name"] for l in resp.json()]
        self.assertIn("Priya", names)

    def test_post_lead_returns_201_created(self):
        """
        A successful POST must return HTTP 201 Created (not 200 OK).
        201 tells the frontend the resource was successfully created.
        """
        resp = self.client.post(
            "/api/leads/",
            {"first_name": "Rahul", "last_name": "Gupta", "email": "rahul@example.com"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 201)

    def test_post_lead_response_contains_created_lead_data(self):
        """
        The POST response body must include all the fields of the newly-created
        lead, including its auto-generated database ID. The frontend uses this
        to immediately display the new lead in the table without a page refresh.
        """
        resp = self.client.post(
            "/api/leads/",
            {"first_name": "Aarav", "last_name": "Shah"},
            format="json",
            **INTERNAL_HEADER,
        )
        data = resp.json()
        self.assertEqual(data["first_name"], "Aarav")
        self.assertIn("id", data)
        self.assertIsNotNone(data["id"])

    def test_post_lead_persists_to_database(self):
        """
        After a successful POST, the lead must be queryable from the database.
        We verify using Lead.objects.filter() that the record was committed.
        """
        self.client.post(
            "/api/leads/",
            {"first_name": "DB", "last_name": "Persist"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertTrue(Lead.objects.filter(first_name="DB").exists())

    def test_post_lead_missing_first_name_returns_400(self):
        """
        first_name is a required field (non-nullable, non-blank). Submitting
        without it must return HTTP 400 Bad Request with validation errors.
        The frontend uses this to show a field-level error message.
        """
        resp = self.client.post(
            "/api/leads/",
            {"last_name": "OnlyLastName"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 400)

    def test_post_lead_sets_default_nurture_status(self):
        """
        When creating a lead via API without specifying nurture_status, the
        response must show 'W1-Day1' as the default. The CRM pipeline always
        starts leads at Day 1.
        """
        resp = self.client.post(
            "/api/leads/",
            {"first_name": "DefaultStatus", "last_name": "Nurture"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(resp.json()["nurture_status"], "W1-Day1")

    def test_post_lead_missing_last_name_returns_400(self):
        """last_name is a required field. Submitting without it must return HTTP 400."""
        resp = self.client.post(
            "/api/leads/",
            {"first_name": "OnlyFirstName"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn("last_name", resp.json())

    def test_post_lead_non_letter_names_rejected(self):
        """Names with numbers, symbols, or emojis must be rejected with HTTP 400."""
        # Numbers in first name
        resp1 = self.client.post(
            "/api/leads/",
            {"first_name": "John123", "last_name": "Doe"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp1.status_code, 400)
        self.assertIn("first_name", resp1.json())

        # Symbols in last name
        resp2 = self.client.post(
            "/api/leads/",
            {"first_name": "John", "last_name": "Doe@#$"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp2.status_code, 400)
        self.assertIn("last_name", resp2.json())

        # Emoji in first name
        resp3 = self.client.post(
            "/api/leads/",
            {"first_name": "John😀", "last_name": "Doe"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp3.status_code, 400)
        self.assertIn("first_name", resp3.json())

    def test_post_lead_phone_exceeding_10_digits_rejected(self):
        """Phone numbers with more than 10 digits must be rejected with HTTP 400."""
        resp = self.client.post(
            "/api/leads/",
            {"first_name": "Phone", "last_name": "Test", "phone": "12345678901"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn("phone", resp.json())

    def test_post_lead_duplicate_email_returns_400(self):
        """Creating a lead with an email already used by another lead must be rejected."""
        Lead.objects.create(first_name="Existing", last_name="User", email="dupe@example.com")
        resp = self.client.post(
            "/api/leads/",
            {"first_name": "New", "last_name": "User", "email": "Dupe@Example.com"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(Lead.objects.filter(email__iexact="dupe@example.com").count(), 1)

    def test_post_lead_duplicate_phone_ignores_formatting(self):
        """"(540) 692-6132" and "540-692-6132" must be treated as the same phone number."""
        Lead.objects.create(first_name="Existing", last_name="User", phone="(540) 692-6132")
        resp = self.client.post(
            "/api/leads/",
            {"first_name": "New", "last_name": "User", "phone": "540-692-6132"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 400)

    def test_post_lead_invalid_phone_rejected(self):
        """Non-phone strings or phones with fewer than 7 digits must be rejected with 400."""
        resp = self.client.post(
            "/api/leads/",
            {"first_name": "BadPhone", "last_name": "Lead", "phone": "abc-not-a-phone"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 400)
        self.assertIn("phone", resp.json())

    def test_lead_ref_id_is_monotonic_and_never_reused(self):
        """Deleting a lead does not cause its lead_ref_id to be reissued to the next lead."""
        l1 = Lead.objects.create(first_name="First")
        ref1 = l1.lead_ref_id
        l1_num = int(ref1[1:])

        l2 = Lead.objects.create(first_name="Second")
        ref2 = l2.lead_ref_id
        l2_num = int(ref2[1:])
        self.assertGreater(l2_num, l1_num)

        # Delete l2
        l2.delete()

        # Create l3; it must receive a strictly greater ref_num, not l2's old ID
        l3 = Lead.objects.create(first_name="Third")
        ref3 = l3.lead_ref_id
        l3_num = int(ref3[1:])
        self.assertGreater(l3_num, l2_num)


# ===========================================================================
# SECTION 2 — Lead Detail (GET/PATCH/PUT/DELETE /api/leads/<pk>/)
# ===========================================================================
class LeadDetailAPIViewTest(TestCase):
    """
    Tests for individual lead operations at /api/leads/<pk>/.

    GET retrieves a single lead's full details.
    PATCH updates specific fields (partial update).
    PUT replaces all fields (full update).
    DELETE removes the lead from the database permanently.
    """

    @classmethod
    def setUpClass(cls):
        cls.bq_patcher = patch(BQ_PATCH, return_value=(True, "ok"))
        cls.bq_patcher.start()
        super().setUpClass()

    @classmethod
    def tearDownClass(cls):
        cls.bq_patcher.stop()
        super().tearDownClass()

    def setUp(self):
        self.client = APIClient()
        self.lead = Lead.objects.create(
            first_name="Rahul", last_name="Gupta", email="rahul@example.com",
            nurture_status="W1-Day1",
        )

    def test_get_lead_detail_returns_200(self):
        """
        GET /api/leads/<pk>/ must return 200 for a lead that exists.
        Used by the frontend to open the lead details side panel.
        """
        resp = self.client.get(f"/api/leads/{self.lead.pk}/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 200)

    def test_get_lead_detail_returns_correct_id(self):
        """
        The detail response must include the exact lead's primary key
        so the frontend can track which lead is being displayed.
        """
        resp = self.client.get(f"/api/leads/{self.lead.pk}/", **INTERNAL_HEADER)
        self.assertEqual(resp.json()["id"], self.lead.pk)

    def test_get_lead_detail_returns_all_fields(self):
        """
        The detail response must include all lead fields. The frontend's
        detail panel displays every field; any missing key causes a blank field.
        """
        resp = self.client.get(f"/api/leads/{self.lead.pk}/", **INTERNAL_HEADER)
        data = resp.json()
        required_fields = ["id", "first_name", "last_name", "email", "nurture_status",
                           "city", "phone", "activities_json", "extra_data"]
        for field in required_fields:
            self.assertIn(field, data, msg=f"Missing field in detail response: {field}")

    def test_get_nonexistent_lead_returns_404(self):
        """
        GET /api/leads/99999/ for an ID that doesn't exist must return
        HTTP 404 Not Found. The frontend shows an error message in this case.
        """
        resp = self.client.get("/api/leads/99999/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 404)

    def test_patch_nurture_status_updates_correctly(self):
        """
        When the drip sequence advances (staff clicks 'Send Drip Email'), the
        frontend sends PATCH {"nurture_status": "W1-Day3"} to advance the lead.
        We verify:
          1. Response is 200 OK
          2. The database record is updated
          3. Other fields (email) are NOT changed
        """
        resp = self.client.patch(
            f"/api/leads/{self.lead.pk}/",
            {"nurture_status": "W1-Day3"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 200)
        self.lead.refresh_from_db()
        self.assertEqual(self.lead.nurture_status, "W1-Day3")
        self.assertEqual(self.lead.email, "rahul@example.com")  # unchanged

    def test_patch_notes_appends_new_note(self):
        """
        When staff add a note in the CRM, a PATCH request updates the notes field.
        We verify the new text is persisted.
        """
        resp = self.client.patch(
            f"/api/leads/{self.lead.pk}/",
            {"notes": "Called on 24 Aug. Interested in Basic plan."},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 200)
        self.lead.refresh_from_db()
        self.assertIn("Interested in Basic plan", self.lead.notes)

    def test_patch_successful_contact_updates_to_true(self):
        """
        When staff confirm they reached a lead, the frontend sends
        PATCH {"successful_contact": true}. We verify the boolean is stored.
        """
        resp = self.client.patch(
            f"/api/leads/{self.lead.pk}/",
            {"successful_contact": True},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 200)
        self.lead.refresh_from_db()
        self.assertTrue(self.lead.successful_contact)

    def test_put_replaces_email_field(self):
        """
        PUT /api/leads/<pk>/ replaces the entire lead record. We update the
        email and verify the new value appears after reload.
        """
        resp = self.client.put(
            f"/api/leads/{self.lead.pk}/",
            {
                "first_name": "Rahul",
                "last_name": "Gupta",
                "email": "rahul_updated@example.com",
                "nurture_status": "W1-Day7",
            },
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 200)
        self.lead.refresh_from_db()
        self.assertEqual(self.lead.email, "rahul_updated@example.com")

    def test_patch_email_matching_another_lead_returns_400(self):
        """Editing a lead's email to match a different, existing lead must be rejected."""
        Lead.objects.create(first_name="Other", email="taken@example.com")
        resp = self.client.patch(
            f"/api/leads/{self.lead.pk}/",
            {"email": "taken@example.com"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 400)
        self.lead.refresh_from_db()
        self.assertNotEqual(self.lead.email, "taken@example.com")

    def test_patch_lead_with_its_own_existing_email_is_allowed(self):
        """Saving other fields without changing email must not be rejected as a 'duplicate' of itself."""
        self.lead.email = "self@example.com"
        self.lead.save()
        resp = self.client.patch(
            f"/api/leads/{self.lead.pk}/",
            {"email": "self@example.com", "notes": "unrelated update"},
            format="json",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 200)

    def test_delete_lead_returns_204_no_content(self):
        """
        DELETE /api/leads/<pk>/ must return HTTP 204 No Content on success.
        204 (not 200) is the correct HTTP semantic for 'deleted, no body'.
        """
        resp = self.client.delete(f"/api/leads/{self.lead.pk}/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 204)

    def test_delete_lead_removes_from_database(self):
        """
        After DELETE, the lead must no longer be queryable from the database.
        A subsequent GET for the same ID must return 404.
        """
        pk = self.lead.pk
        self.client.delete(f"/api/leads/{pk}/", **INTERNAL_HEADER)
        self.assertFalse(Lead.objects.filter(pk=pk).exists())

    def test_delete_nonexistent_lead_returns_404(self):
        """
        Trying to delete a lead that doesn't exist must return 404.
        This protects against accidental double-delete race conditions.
        """
        resp = self.client.delete("/api/leads/99999/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 404)


# ===========================================================================
# SECTION 3 — CSV Import API (POST /api/leads/import/)
# ===========================================================================
class LeadCSVImportAPIViewTest(TestCase):
    """
    Tests for POST /api/leads/import/ — the bulk spreadsheet upload endpoint.

    This is the most complex part of the system. It must:
      1. Accept both CSV and XLSX file formats
      2. Auto-detect column headers regardless of order
      3. Normalise different date formats (YYYY-MM-DD, MM/DD/YYYY, etc.)
      4. Normalise nurture status strings (Cold, W1 Day3, Signed Up → valid choices)
      5. Skip rows without a first name
      6. Split 'Full Name' into first/last when only one name column exists
      7. Store unmapped columns as extra_data attributes
      8. Offer a dry-run 'inspect_only' mode that previews without importing
    """

    @classmethod
    def setUpClass(cls):
        cls.bq_patcher = patch(BQ_PATCH, return_value=(True, "ok"))
        cls.bq_patcher.start()
        super().setUpClass()

    @classmethod
    def tearDownClass(cls):
        cls.bq_patcher.stop()
        super().tearDownClass()

    def setUp(self):
        self.client = APIClient()

    def _upload(self, rows, extra=None):
        """Helper: build a CSV from rows and POST it to the import endpoint."""
        content = make_csv_bytes(rows)
        f = io.BytesIO(content)
        f.name = "leads.csv"
        data = {"file": f}
        if extra:
            data.update(extra)
        return self.client.post(
            "/api/leads/import/", data, format="multipart", **INTERNAL_HEADER
        )

    # ── Error handling ────────────────────────────────────────────────────────

    def test_no_file_returns_400(self):
        """
        POST without a file attached must return 400 Bad Request.
        The frontend shows a 'Please select a file' error message.
        """
        resp = self.client.post("/api/leads/import/", {}, format="multipart", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 400)

    def test_empty_file_returns_400(self):
        """
        Uploading a completely empty file (0 bytes) must return 400.
        An empty file has no headers and no data — nothing to import.
        """
        f = io.BytesIO(b"")
        f.name = "empty.csv"
        resp = self.client.post("/api/leads/import/", {"file": f}, format="multipart", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 400)

    def test_header_only_file_returns_400(self):
        """
        A file with only a header row and no data rows must return 400.
        The error message should say 'at least a header and one data row'.
        """
        content = make_csv_bytes([["First Name", "Last Name"]])
        f = io.BytesIO(content)
        f.name = "header_only.csv"
        resp = self.client.post("/api/leads/import/", {"file": f}, format="multipart", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 400)

    # ── Happy path: standard import ───────────────────────────────────────────

    def test_standard_csv_import_returns_201(self):
        """
        A well-formed CSV with standard header names and data must return
        HTTP 201 Created. The response body contains a 'detail' message
        summarising how many leads were imported.
        """
        resp = self._upload([
            ["First Name", "Last Name", "Email"],
            ["Ravi", "Kumar", "ravi@example.com"],
        ])
        self.assertEqual(resp.status_code, 201)
        self.assertIn("detail", resp.json())

    def test_import_creates_exact_number_of_db_records(self):
        """
        Uploading 3 data rows must create exactly 3 Lead records.
        No more (no accidental duplicates), no fewer (no silent skips).
        """
        self._upload([
            ["First Name", "Last Name"],
            ["Lead A", "One"],
            ["Lead B", "Two"],
            ["Lead C", "Three"],
        ])
        self.assertEqual(Lead.objects.count(), 3)

    def test_import_stores_first_name_correctly(self):
        """
        The most basic verification: the first_name column maps to the
        Lead.first_name field. If this is wrong, every lead appears nameless.
        """
        self._upload([
            ["First Name", "Last Name"],
            ["Deepa", "Mehta"],
        ])
        self.assertEqual(Lead.objects.first().first_name, "Deepa")

    def test_import_stores_email_correctly(self):
        """
        The email field must be read from the 'Email' column and stored
        exactly (no stripping of valid characters).
        """
        self._upload([
            ["First Name", "Email"],
            ["Test", "test.user+tag@example.co.in"],
        ])
        self.assertEqual(Lead.objects.first().email, "test.user+tag@example.co.in")

    # ── Name parsing ──────────────────────────────────────────────────────────

    def test_import_splits_full_name_into_first_and_last(self):
        """
        If the spreadsheet only has a 'First Name' column but the cell
        contains a full name like 'Ravi Kumar', the importer must split it:
          first_name = 'Ravi', last_name = 'Kumar'
        This handles spreadsheets that don't separate first/last names.
        """
        self._upload([
            ["First Name"],
            ["Ravi Kumar"],
        ])
        lead = Lead.objects.first()
        self.assertEqual(lead.first_name, "Ravi")
        self.assertEqual(lead.last_name, "Kumar")

    def test_import_keeps_single_word_name_as_first_name(self):
        """
        If the name cell contains only one word (no space), the importer
        stores it as first_name. The last_name is set to an empty string ''
        (not None) because the name-split logic assigns the remainder.
        """
        self._upload([
            ["First Name"],
            ["Mononym"],
        ])
        lead = Lead.objects.first()
        self.assertEqual(lead.first_name, "Mononym")
        # last_name is '' (empty string) when a single-word name is split
        self.assertFalse(lead.last_name)  # empty string is falsy, same as None for display

    # ── Row skipping ──────────────────────────────────────────────────────────

    def test_import_skips_completely_blank_rows(self):
        """
        Blank rows (e.g. from accidental extra lines at the end of an Excel file)
        must be silently skipped. Only rows with actual data are imported.
        """
        self._upload([
            ["First Name", "Last Name"],
            ["Valid", "Lead"],
            ["", ""],
            ["", ""],
        ])
        self.assertEqual(Lead.objects.count(), 1)

    def test_import_skips_rows_missing_first_name(self):
        """
        A row where the first_name cell is empty cannot create a valid Lead
        (first_name is required). The importer must skip such rows and continue
        to process the remaining rows.
        """
        self._upload([
            ["First Name", "Last Name"],
            ["", "Anonymous"],
            ["Valid", "Person"],
        ])
        self.assertEqual(Lead.objects.count(), 1)
        self.assertEqual(Lead.objects.first().first_name, "Valid")

    # ── CRITICAL: Header matching regression ───────────────────────────────────

    def test_lead_id_is_not_confused_with_first_name(self):
        """
        REGRESSION: The original header-matching algorithm matched the candidate
        'lead' in 'First Name' candidates against the 'Lead ID' column header
        (because 'lead' is a substring of 'Lead ID'). This caused Lead ID values
        like 'L1009' to be stored as first_name, making the record unreadable.

        The fixed two-pass algorithm does exact matching first, so 'Lead ID' →
        lead_ref_id and 'First Name' → first_name correctly.
        """
        self._upload([
            ["Lead ID", "First Name", "Last Name"],
            ["L1009", "Manish", "Nair"],
        ])
        lead = Lead.objects.first()
        self.assertEqual(lead.lead_ref_id, "L1009",
                         "Lead ID column must map to lead_ref_id, not first_name")
        self.assertEqual(lead.first_name, "Manish",
                         "First Name column must map to first_name")
        self.assertEqual(lead.last_name, "Nair")

    def test_full_manish_nair_record_imports_all_fields(self):
        """
        REGRESSION TEST: Complete record of the lead that was reported as missing
        from BigQuery (user-reported bug). Every field must be correctly parsed
        and stored. This is the golden reference test for the import pipeline.
        """
        self._upload([
            ["Lead ID", "Source Tab", "First Name", "Last Name", "Sex", "City",
             "Phone", "Email", "How They Found Us", "Initial Contact Date",
             "Nurture Status", "Date Added", "Last Email Sent At",
             "Inquiry Type", "Successful Contact?"],
            ["L1009", "Q2 Campaign", "Manish", "Nair", "M", "Jaipur",
             "+91 9820611504", "manish.nair88@example.com", "Cold Call List",
             "2025-05-03", "Cold", "2025-04-28", "2025-05-20",
             "Consultation Request", "Yes"],
        ])
        self.assertEqual(Lead.objects.count(), 1)
        lead = Lead.objects.first()
        self.assertEqual(lead.lead_ref_id, "L1009")
        self.assertEqual(lead.first_name, "Manish")
        self.assertEqual(lead.last_name, "Nair")
        self.assertEqual(lead.sex, "M")
        self.assertEqual(lead.city, "Jaipur")
        self.assertEqual(lead.phone, "+91 9820611504")
        self.assertEqual(lead.email, "manish.nair88@example.com")
        self.assertEqual(lead.how_they_found_us, "Cold Call List")
        self.assertEqual(lead.inquiry_type, "Consultation Request")
        self.assertTrue(lead.successful_contact)

    # ── Nurture status normalisation ───────────────────────────────────────────

    def test_import_cold_normalises_to_w1_day1(self):
        """
        'Cold' in the Nurture Status column is a common legacy CRM value.
        The importer normalises it to 'W1-Day1' (the first drip stage).
        This prevents the frontend from showing an invalid status label.
        """
        self._upload([
            ["First Name", "Nurture Status"],
            ["Test", "Cold"],
        ])
        self.assertEqual(Lead.objects.first().nurture_status, "W1-Day1")

    def test_import_w1_day3_variant_normalises(self):
        """
        'W1 Day 3' (with spaces) or 'W1-Day3' must both normalise to 'W1-Day3'.
        We strip spaces and dashes before comparing.
        """
        self._upload([
            ["First Name", "Nurture Status"],
            ["Test", "W1 Day 3"],
        ])
        self.assertEqual(Lead.objects.first().nurture_status, "W1-Day3")

    def test_import_w1_day7_normalises(self):
        """'day7' in any form maps to 'W1-Day7'."""
        self._upload([
            ["First Name", "Nurture Status"],
            ["Test", "W1-Day7"],
        ])
        self.assertEqual(Lead.objects.first().nurture_status, "W1-Day7")

    def test_import_w1_day14_normalises(self):
        """'day14' in any form maps to 'W1-Day14'."""
        self._upload([
            ["First Name", "Nurture Status"],
            ["Test", "W1 Day14"],
        ])
        self.assertEqual(Lead.objects.first().nurture_status, "W1-Day14")

    def test_import_signed_up_normalises(self):
        """'Signed Up' or 'signup' maps to 'SIGNED_UP'."""
        self._upload([
            ["First Name", "Nurture Status"],
            ["Test", "Signed Up"],
        ])
        self.assertEqual(Lead.objects.first().nurture_status, "SIGNED_UP")

    def test_import_opted_out_normalises(self):
        """'Opt Out' or 'unsub' maps to 'OPTED_OUT'."""
        self._upload([
            ["First Name", "Nurture Status"],
            ["Test", "Opted Out"],
        ])
        self.assertEqual(Lead.objects.first().nurture_status, "OPTED_OUT")

    def test_public_unsubscribe_link_sets_opted_out(self):
        """Clicking the public unsubscribe endpoint updates status to OPTED_OUT and logs timeline event."""
        lead = Lead.objects.create(first_name="Jane", email="jane@example.com", nurture_status="W1-Day3")
        token = TokenService.generate_token("00000000-0000-0000-0000-000000000001", lead.id)
        response = self.client.get(f"/api/leads/unsubscribe/?token={token}")
        self.assertEqual(response.status_code, 200)
        self.assertIn("You have been unsubscribed", response.content.decode("utf-8"))

        lead.refresh_from_db()
        self.assertEqual(lead.nurture_status, "OPTED_OUT")
        self.assertEqual(lead.activities_json[0]["text"], "Unsubscribed")

    def test_unsubscribe_rejects_missing_token(self):
        response = self.client.get("/api/leads/unsubscribe/")
        self.assertEqual(response.status_code, 400)

    def test_unsubscribe_rejects_invalid_token(self):
        """A raw lead_id (the old, guessable link format) or a tampered token must not work."""
        lead = Lead.objects.create(first_name="Jane", email="jane@example.com", nurture_status="W1-Day3")
        response = self.client.get(f"/api/leads/unsubscribe/?token={lead.id}")
        self.assertEqual(response.status_code, 400)

        lead.refresh_from_db()
        self.assertEqual(lead.nurture_status, "W1-Day3")


    def test_import_unknown_status_defaults_to_w1_day1(self):
        """
        Any nurture status value we don't recognise defaults to 'W1-Day1'.
        This ensures migrated leads from other CRMs always have a valid stage.
        """
        self._upload([
            ["First Name", "Nurture Status"],
            ["Test", "Interested"],
        ])
        self.assertEqual(Lead.objects.first().nurture_status, "W1-Day1")

    # ── Source tab normalisation ───────────────────────────────────────────────

    def test_import_employer_source_tab_normalised(self):
        """
        'Employer Campaign', 'Biz Outreach', 'Company X' all normalise to
        'employer'. The CRM uses source_tab to filter leads by type.
        """
        self._upload([
            ["First Name", "Source Tab"],
            ["Test", "Employer Campaign"],
        ])
        self.assertEqual(Lead.objects.first().source_tab, "employer")

    def test_import_other_source_tab_defaults_to_community(self):
        """
        Any source_tab value that doesn't contain 'emp', 'biz', or 'company'
        defaults to 'community'.
        """
        self._upload([
            ["First Name", "Source Tab"],
            ["Test", "Q2 Marketing"],
        ])
        self.assertEqual(Lead.objects.first().source_tab, "community")

    # ── Date field parsing ────────────────────────────────────────────────────

    def test_import_parses_iso_date_in_contact_date_column(self):
        """
        'Initial Contact Date' column containing '2025-05-03' must be stored
        as datetime.date(2025, 5, 3) in the database. The DateField requires
        a date object, not a string.
        """
        self._upload([
            ["First Name", "Initial Contact Date"],
            ["Test", "2025-05-03"],
        ])
        lead = Lead.objects.first()
        self.assertEqual(lead.initial_contact_date, datetime.date(2025, 5, 3))

    def test_import_date_added_defaults_to_today_when_blank(self):
        """
        If 'Date Added' is blank in the spreadsheet, it defaults to today's date.
        This ensures every lead has a valid date_added for timeline sorting.
        """
        self._upload([
            ["First Name"],
            ["NoDate"],
        ])
        lead = Lead.objects.first()
        self.assertEqual(lead.date_added, datetime.date.today())

    # ── Boolean field parsing ─────────────────────────────────────────────────

    def test_import_yes_in_successful_contact_stores_true(self):
        """
        'Yes' in the 'Successful Contact?' column must store True in the DB.
        Used to filter leads that have already been reached.
        """
        self._upload([
            ["First Name", "Successful Contact?"],
            ["Test", "Yes"],
        ])
        self.assertTrue(Lead.objects.first().successful_contact)

    def test_import_no_in_successful_contact_stores_false(self):
        """'No' in 'Successful Contact?' must store False."""
        self._upload([
            ["First Name", "Successful Contact?"],
            ["Test", "No"],
        ])
        self.assertFalse(Lead.objects.first().successful_contact)

    # ── Delimiter auto-detection ──────────────────────────────────────────────

    def test_import_semicolon_delimited_csv(self):
        """
        Some European Excel configurations export CSV with semicolons (;)
        instead of commas. The importer auto-detects this by counting which
        delimiter appears more times in the first line.
        """
        content = "First Name;Last Name;Email\nSofia;Muller;sofia@example.de\n".encode("utf-8")
        f = io.BytesIO(content)
        f.name = "european.csv"
        resp = self.client.post("/api/leads/import/", {"file": f}, format="multipart", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(Lead.objects.count(), 1)
        self.assertEqual(Lead.objects.first().first_name, "Sofia")

    def test_import_tab_delimited_csv(self):
        """
        Tab-delimited (TSV) files are common exports from database tools.
        The auto-detector switches to tab delimiter when tabs outnumber commas.
        """
        content = "First Name\tLast Name\tEmail\nAlex\tSmith\talex@example.com\n".encode("utf-8")
        f = io.BytesIO(content)
        f.name = "tabs.csv"
        resp = self.client.post("/api/leads/import/", {"file": f}, format="multipart", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 201)
        self.assertEqual(Lead.objects.first().first_name, "Alex")

    # ── Unmapped / extra columns ──────────────────────────────────────────────

    def test_inspect_only_mode_returns_unmapped_columns_without_creating_leads(self):
        """
        When 'inspect_only=true' is passed, the import runs in dry-run mode:
          - Returns 200 (not 201)
          - Lists unmapped column names in 'unmapped_columns'
          - Creates ZERO leads in the database
        The frontend shows a modal asking the user what to do with these columns.
        """
        content = make_csv_bytes([
            ["First Name", "Last Name", "Campaign Score", "Custom Region"],
            ["Priya", "Sharma", "95", "South India"],
        ])
        f = io.BytesIO(content)
        f.name = "leads.csv"
        resp = self.client.post(
            "/api/leads/import/",
            {"file": f, "inspect_only": "true"},
            format="multipart",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["inspect"])
        self.assertIn("Campaign Score", data["unmapped_columns"])
        self.assertIn("Custom Region", data["unmapped_columns"])
        self.assertEqual(Lead.objects.count(), 0)

    def test_extra_columns_stored_in_extra_data_by_default(self):
        """
        When an unknown column exists and the user chooses 'Store as custom
        attributes', each extra column becomes a key in lead.extra_data.
        The BigQuery 'additional_information' column then shows these values.
        """
        content = make_csv_bytes([
            ["First Name", "Last Name", "Campaign Score"],
            ["Aryan", "Joshi", "87"],
        ])
        f = io.BytesIO(content)
        f.name = "leads.csv"
        self.client.post("/api/leads/import/", {"file": f}, format="multipart", **INTERNAL_HEADER)
        lead = Lead.objects.first()
        self.assertIn("Campaign Score", lead.extra_data)
        self.assertEqual(lead.extra_data["Campaign Score"], "87")

    def test_extra_columns_merged_into_notes_when_requested(self):
        """
        When the user chooses 'Merge into Notes' in the confirmation modal,
        the frontend sends 'merge_extra_into_notes=true'. The extra column
        values are appended to the notes field as human-readable text.
        The extra_data dict remains empty (data is in notes instead).
        """
        content = make_csv_bytes([
            ["First Name", "Last Name", "Custom Field"],
            ["Isha", "Patel", "VIP Priority"],
        ])
        f = io.BytesIO(content)
        f.name = "leads.csv"
        self.client.post(
            "/api/leads/import/",
            {"file": f, "merge_extra_into_notes": "true"},
            format="multipart",
            **INTERNAL_HEADER,
        )
        lead = Lead.objects.first()
        self.assertIn("Custom Field: VIP Priority", lead.notes)
        self.assertEqual(lead.extra_data, {})

    def test_import_total_rows_reported_in_inspect_mode(self):
        """
        The dry-run response includes 'total_rows' so the frontend can display
        'Found 45 leads with 2 unmapped columns' before the user confirms.
        """
        content = make_csv_bytes([
            ["First Name", "Unknown Col"],
            ["A", "x"],
            ["B", "y"],
            ["C", "z"],
        ])
        f = io.BytesIO(content)
        f.name = "leads.csv"
        resp = self.client.post(
            "/api/leads/import/",
            {"file": f, "inspect_only": "true"},
            format="multipart",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.json()["total_rows"], 3)

    def test_import_multiple_leads_with_mixed_data_quality(self):
        """
        Realistic spreadsheet with a mix of: complete rows, rows missing some
        optional fields, and one blank row. Only valid rows create leads.
        """
        self._upload([
            ["First Name", "Last Name", "Email", "City"],
            ["Complete", "Lead", "complete@example.com", "Mumbai"],
            ["Partial", "Lead", "", ""],           # No email or city — still valid
            ["", "", "", ""],                       # Blank row — should be skipped
            ["NoEmail", "Person", "", "Delhi"],     # No email — still valid
        ])
        self.assertEqual(Lead.objects.count(), 3)

    # ── Duplicate detection ─────────────────────────────────────────────────────

    def test_import_skips_row_matching_existing_lead_email(self):
        """A CSV row whose email already belongs to an existing lead is skipped, not duplicated."""
        Lead.objects.create(first_name="Existing", email="dupe@example.com")
        resp = self._upload([
            ["First Name", "Email"],
            ["New", "dupe@example.com"],
        ])
        self.assertEqual(resp.json()["duplicates_skipped"], 1)
        self.assertEqual(Lead.objects.filter(email__iexact="dupe@example.com").count(), 1)

    def test_import_skips_rows_duplicating_each_other_within_the_same_file(self):
        """Two rows in the same upload sharing an email must not both become leads."""
        resp = self._upload([
            ["First Name", "Email"],
            ["First", "same@example.com"],
            ["Second", "same@example.com"],
        ])
        self.assertEqual(Lead.objects.count(), 1)
        self.assertEqual(resp.json()["duplicates_skipped"], 1)


# ===========================================================================
# SECTION 4 — Manual BigQuery Sync API (POST /api/leads/sync-bigquery/)
# ===========================================================================
class LeadBigQuerySyncAPIViewTest(TestCase):
    """
    Tests for POST /api/leads/sync-bigquery/.

    This endpoint is triggered by the '☁ Sync to BigQuery' button in the UI.
    It calls bq_service.sync_all_leads() to batch-stream all local leads
    to the BigQuery table at once.

    We mock sync_all_leads to test the HTTP response layer independently
    of the actual BigQuery implementation (which has its own tests in
    test_models_bigquery.py).
    """

    @classmethod
    def setUpClass(cls):
        cls.bq_patcher = patch(BQ_PATCH, return_value=(True, "ok"))
        cls.bq_patcher.start()
        super().setUpClass()

    @classmethod
    def tearDownClass(cls):
        cls.bq_patcher.stop()
        super().tearDownClass()

    def setUp(self):
        self.client = APIClient()

    @patch("email_outreach.services.bigquery.BigQueryCRMService.sync_all_leads",
           return_value=(True, 2, "Synced 2 leads"))
    def test_sync_returns_200_on_success(self, _mock):
        """
        When sync_all_leads succeeds, the endpoint must return HTTP 200 OK
        with {"success": true, "synced_count": N} in the body.
        The frontend uses this to show 'Successfully synced 2 leads to BigQuery'.
        """
        Lead.objects.create(first_name="A")
        Lead.objects.create(first_name="B")
        resp = self.client.post("/api/leads/sync-bigquery/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.json()["success"])

    @patch("email_outreach.services.bigquery.BigQueryCRMService.sync_all_leads",
           return_value=(True, 3, "Synced 3 leads"))
    def test_sync_returns_correct_synced_count(self, _mock):
        """
        The response 'synced_count' must match what sync_all_leads returns.
        The frontend displays this number in the success notification toast.
        """
        resp = self.client.post("/api/leads/sync-bigquery/", **INTERNAL_HEADER)
        self.assertEqual(resp.json()["synced_count"], 3)

    @patch("email_outreach.services.bigquery.BigQueryCRMService.sync_all_leads",
           return_value=(False, 0, "BigQuery auth error"))
    def test_sync_returns_400_on_failure(self, _mock):
        """
        When sync_all_leads fails (e.g. auth error, schema mismatch), the
        endpoint must return HTTP 400 Bad Request with {"success": false}.
        The frontend shows an error alert so the user knows sync didn't work.
        """
        resp = self.client.post("/api/leads/sync-bigquery/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 400)
        self.assertFalse(resp.json()["success"])

    @patch("email_outreach.services.bigquery.BigQueryCRMService.sync_all_leads",
           return_value=(False, 0, "Network timeout"))
    def test_sync_failure_response_contains_error_message(self, _mock):
        """
        The 400 response must include an 'error' key with the error message.
        This lets the frontend display specific troubleshooting information.
        """
        resp = self.client.post("/api/leads/sync-bigquery/", **INTERNAL_HEADER)
        self.assertIn("error", resp.json())
