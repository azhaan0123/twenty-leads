"""
Tests for the automated drip-email scheduling feature:
  - email_outreach.services.drip (find_due_leads, try_claim_run, run_due_drips,
    flip_stale_leads_to_non_responsive)
  - the AutomationScheduleView API (GET/PATCH /internal/automation-schedule/)

BigQuery sync is mocked throughout since every Lead.save() fires that signal.
"""
import datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from email_outreach.models import AutomationSchedule, ClientSMTPConfig, EmailSendLog, Lead
from email_outreach.services import drip

INTERNAL_HEADER = {"HTTP_X_INTERNAL_TOKEN": "dev-internal-token"}
BQ_PATCH = patch("email_outreach.services.bigquery.BigQueryCRMService.sync_lead", return_value=(True, "ok"))


def make_lead(**kwargs):
    defaults = {
        "first_name": "Test",
        "last_name": "Lead",
        "email": "test@example.com",
        "nurture_status": "W1-Day1",
    }
    defaults.update(kwargs)
    with BQ_PATCH:
        return Lead.objects.create(**defaults)


class FindDueLeadsTest(TestCase):
    def test_day1_lead_due_when_date_added_today_and_never_emailed(self):
        lead = make_lead(nurture_status="W1-Day1", date_added=timezone.now().date(), last_email_sent_at=None)
        self.assertIn(lead, drip.find_due_leads())

    def test_day1_lead_not_due_without_date_added(self):
        lead = make_lead(nurture_status="W1-Day1", date_added=None, last_email_sent_at=None)
        self.assertNotIn(lead, drip.find_due_leads())

    def test_day3_lead_due_after_2_day_gap(self):
        sent = timezone.now() - datetime.timedelta(days=2, hours=1)
        lead = make_lead(nurture_status="W1-Day3", last_email_sent_at=sent)
        self.assertIn(lead, drip.find_due_leads())

    def test_day3_lead_not_due_before_2_day_gap(self):
        sent = timezone.now() - datetime.timedelta(hours=5)
        lead = make_lead(nurture_status="W1-Day3", last_email_sent_at=sent)
        self.assertNotIn(lead, drip.find_due_leads())

    def test_day7_lead_due_after_4_day_gap(self):
        sent = timezone.now() - datetime.timedelta(days=4, hours=1)
        lead = make_lead(nurture_status="W1-Day7", last_email_sent_at=sent)
        self.assertIn(lead, drip.find_due_leads())

    def test_day14_lead_due_after_7_day_gap(self):
        sent = timezone.now() - datetime.timedelta(days=7, hours=1)
        lead = make_lead(nurture_status="W1-Day14", last_email_sent_at=sent)
        self.assertIn(lead, drip.find_due_leads())

    def test_terminal_statuses_never_due(self):
        for terminal in ("SIGNED_UP", "OPTED_OUT", "NON_RESPONSIVE"):
            sent = timezone.now() - datetime.timedelta(days=30)
            lead = make_lead(nurture_status=terminal, last_email_sent_at=sent)
            self.assertNotIn(lead, drip.find_due_leads())

    def test_lead_without_email_never_due(self):
        sent = timezone.now() - datetime.timedelta(days=10)
        lead = make_lead(nurture_status="W1-Day3", email="", last_email_sent_at=sent)
        self.assertNotIn(lead, drip.find_due_leads())


class FlipStaleLeadsTest(TestCase):
    def test_flips_after_7_days_past_day14(self):
        sent = timezone.now() - datetime.timedelta(days=8)
        lead = make_lead(nurture_status="W1-Day14", last_email_sent_at=sent)
        flipped = drip.flip_stale_leads_to_non_responsive()
        lead.refresh_from_db()
        self.assertEqual(flipped, 1)
        self.assertEqual(lead.nurture_status, "NON_RESPONSIVE")

    def test_does_not_flip_before_7_days(self):
        sent = timezone.now() - datetime.timedelta(days=3)
        lead = make_lead(nurture_status="W1-Day14", last_email_sent_at=sent)
        flipped = drip.flip_stale_leads_to_non_responsive()
        lead.refresh_from_db()
        self.assertEqual(flipped, 0)
        self.assertEqual(lead.nurture_status, "W1-Day14")


class TryClaimRunTest(TestCase):
    # Pin time_zone to UTC in these tests so comparing run_at_time against
    # timezone.now() (UTC) is valid — the timezone-conversion itself is
    # covered separately by TryClaimRunTimezoneTest below.
    def test_not_due_before_scheduled_time_today(self):
        schedule = AutomationSchedule.get_solo()
        schedule.time_zone = 'UTC'
        schedule.run_at_time = (timezone.now() + datetime.timedelta(hours=1)).time()
        schedule.save()
        self.assertFalse(drip.try_claim_run())

    def test_due_once_scheduled_time_today_has_passed(self):
        schedule = AutomationSchedule.get_solo()
        schedule.time_zone = 'UTC'
        schedule.run_at_time = (timezone.now() - datetime.timedelta(minutes=1)).time()
        schedule.save()
        self.assertTrue(drip.try_claim_run())

    def test_does_not_reclaim_same_day(self):
        schedule = AutomationSchedule.get_solo()
        schedule.time_zone = 'UTC'
        schedule.run_at_time = (timezone.now() - datetime.timedelta(minutes=1)).time()
        schedule.save()
        self.assertTrue(drip.try_claim_run())
        self.assertFalse(drip.try_claim_run())

    def test_claims_again_the_next_day(self):
        schedule = AutomationSchedule.get_solo()
        schedule.time_zone = 'UTC'
        schedule.run_at_time = (timezone.now() - datetime.timedelta(minutes=1)).time()
        schedule.last_run_at = timezone.now() - datetime.timedelta(days=1)
        schedule.save()
        self.assertTrue(drip.try_claim_run())


class TryClaimRunTimezoneTest(TestCase):
    """Proves run_at_time is evaluated in the schedule's own time_zone, not the server's/UTC."""

    def test_uses_schedule_timezone_not_utc(self):
        now_eastern = timezone.now().astimezone(ZoneInfo('America/New_York'))
        schedule = AutomationSchedule.get_solo()
        schedule.time_zone = 'America/New_York'
        schedule.run_at_time = (now_eastern - datetime.timedelta(minutes=1)).time()
        schedule.save()
        self.assertTrue(drip.try_claim_run())

    def test_not_due_yet_in_configured_timezone(self):
        now_eastern = timezone.now().astimezone(ZoneInfo('America/New_York'))
        schedule = AutomationSchedule.get_solo()
        schedule.time_zone = 'America/New_York'
        schedule.run_at_time = (now_eastern + datetime.timedelta(minutes=5)).time()
        schedule.save()
        self.assertFalse(drip.try_claim_run())


class RunDueDripsEndToEndTest(TestCase):
    def setUp(self):
        with BQ_PATCH:
            self.smtp_config = ClientSMTPConfig.objects.create(
                client_id="00000000-0000-0000-0000-000000000001",
                from_address="clinic@example.com",
                host="smtp.example.com",
                port=587,
                username="clinic@example.com",
                password="app-password",
                is_active=True,
            )

    @patch("email_outreach.services.email.SecureEmailService.send_secure_email", return_value=True)
    def test_due_lead_gets_emailed_and_advanced(self, mock_send):
        lead = make_lead(nurture_status="W1-Day1", date_added=timezone.now().date(), last_email_sent_at=None)
        result = drip.run_due_drips()
        lead.refresh_from_db()
        self.assertEqual(result["sent"], 1)
        self.assertEqual(lead.nurture_status, "W1-Day3")
        self.assertIsNotNone(lead.last_email_sent_at)
        self.assertEqual(EmailSendLog.objects.filter(patient_reference_id=f"lead_{lead.id}").count(), 1)

    @patch("email_outreach.services.email.SecureEmailService.send_secure_email", return_value=False)
    def test_smtp_failure_does_not_advance_status(self, mock_send):
        lead = make_lead(nurture_status="W1-Day1", date_added=timezone.now().date(), last_email_sent_at=None)
        result = drip.run_due_drips()
        lead.refresh_from_db()
        self.assertEqual(result["failed"], 1)
        self.assertEqual(lead.nurture_status, "W1-Day1")

    @patch("email_outreach.services.email.SecureEmailService.send_secure_email", return_value=True)
    def test_attachments_pass_through_to_smtp_service(self, mock_send):
        lead = make_lead(nurture_status="W1-Day1", date_added=timezone.now().date(), last_email_sent_at=None)
        attachments = [{"filename": "brochure.pdf", "content": b"%PDF-1.4 fake", "mimetype": "application/pdf"}]

        drip.send_drip_email_to_lead(lead, attachments=attachments)

        self.assertEqual(mock_send.call_args.kwargs["attachments"], attachments)

    @patch("email_outreach.services.email.SecureEmailService.send_secure_email", return_value=True)
    def test_no_attachments_passes_none(self, mock_send):
        lead = make_lead(nurture_status="W1-Day1", date_added=timezone.now().date(), last_email_sent_at=None)
        drip.send_drip_email_to_lead(lead)
        self.assertIsNone(mock_send.call_args.kwargs["attachments"])


class LeadSendDripViewAttachmentTest(TestCase):
    """Proves the send-drip endpoint can carry an attachment through today,
    even though no drip template currently ships with one by default."""

    def setUp(self):
        self.client_api = APIClient()
        with BQ_PATCH:
            ClientSMTPConfig.objects.create(
                client_id="00000000-0000-0000-0000-000000000003",
                from_address="clinic3@example.com",
                host="smtp.example.com",
                port=587,
                username="clinic3@example.com",
                password="app-password",
                is_active=True,
            )
        self.lead = make_lead(nurture_status="W1-Day1")

    @patch("email_outreach.services.email.SecureEmailService.send_secure_email", return_value=True)
    def test_uploaded_file_reaches_smtp_service_as_attachment(self, mock_send):
        from django.core.files.uploadedfile import SimpleUploadedFile

        upload = SimpleUploadedFile("welcome-packet.pdf", b"%PDF-1.4 content", content_type="application/pdf")
        resp = self.client_api.post(
            f"/api/leads/{self.lead.id}/send-drip/",
            {"template_name": "W1-Day1", "attachments": upload},
            format="multipart",
            **INTERNAL_HEADER,
        )
        self.assertEqual(resp.status_code, 200)
        sent_attachments = mock_send.call_args.kwargs["attachments"]
        self.assertEqual(len(sent_attachments), 1)
        self.assertEqual(sent_attachments[0]["filename"], "welcome-packet.pdf")
        self.assertEqual(sent_attachments[0]["mimetype"], "application/pdf")
        self.assertEqual(sent_attachments[0]["content"], b"%PDF-1.4 content")


class AutomationScheduleViewTest(TestCase):
    def setUp(self):
        self.client_api = APIClient()

    def test_get_requires_internal_auth(self):
        resp = self.client_api.get("/internal/automation-schedule/")
        self.assertEqual(resp.status_code, 403)

    def test_get_returns_defaults(self):
        resp = self.client_api.get("/internal/automation-schedule/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["run_at_time"], "09:00:00")
        self.assertEqual(resp.data["time_zone"], "America/New_York")

    def test_patch_updates_run_at_time(self):
        resp = self.client_api.patch(
            "/internal/automation-schedule/", {"run_at_time": "14:30:00"}, format="json", **INTERNAL_HEADER
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["run_at_time"], "14:30:00")
        self.assertEqual(str(AutomationSchedule.get_solo().run_at_time), "14:30:00")

    def test_patch_updates_time_zone(self):
        resp = self.client_api.patch(
            "/internal/automation-schedule/", {"time_zone": "America/Los_Angeles"}, format="json", **INTERNAL_HEADER
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["time_zone"], "America/Los_Angeles")
        self.assertEqual(AutomationSchedule.get_solo().time_zone, "America/Los_Angeles")

    def test_patch_rejects_invalid_time_zone(self):
        resp = self.client_api.patch(
            "/internal/automation-schedule/", {"time_zone": "Not/AZone"}, format="json", **INTERNAL_HEADER
        )
        self.assertEqual(resp.status_code, 400)

    def test_patch_rejects_invalid_run_at_time(self):
        """Invalid time strings like 25:99 or invalid formats must be rejected with 400."""
        resp = self.client_api.patch(
            "/internal/automation-schedule/", {"run_at_time": "25:99"}, format="json", **INTERNAL_HEADER
        )
        self.assertEqual(resp.status_code, 400)

    def test_patch_ignores_last_run_at(self):
        fixed = timezone.now() - datetime.timedelta(days=1)
        AutomationSchedule.objects.create(pk=1, last_run_at=fixed)
        resp = self.client_api.patch(
            "/internal/automation-schedule/", {"last_run_at": timezone.now().isoformat()}, format="json", **INTERNAL_HEADER
        )
        self.assertEqual(resp.status_code, 200)
        schedule = AutomationSchedule.get_solo()
        self.assertEqual(schedule.last_run_at, fixed)


class AutomationRunNowViewTest(TestCase):
    def setUp(self):
        self.client_api = APIClient()
        with BQ_PATCH:
            ClientSMTPConfig.objects.create(
                client_id="00000000-0000-0000-0000-000000000002",
                from_address="clinic2@example.com",
                host="smtp.example.com",
                port=587,
                username="clinic2@example.com",
                password="app-password",
                is_active=True,
            )

    def test_requires_internal_auth(self):
        resp = self.client_api.post("/internal/automation-schedule/run-now/")
        self.assertEqual(resp.status_code, 403)

    @patch("email_outreach.services.email.SecureEmailService.send_secure_email", return_value=True)
    def test_sends_due_leads_immediately_ignoring_run_at_time(self, mock_send):
        # Scheduled time is hours away — a plain scheduled run wouldn't fire yet,
        # but "Send All" should still send anything actually due right now.
        schedule = AutomationSchedule.get_solo()
        schedule.run_at_time = (timezone.now() + datetime.timedelta(hours=2)).time()
        schedule.save()

        lead = make_lead(nurture_status="W1-Day1", date_added=timezone.now().date(), last_email_sent_at=None)

        resp = self.client_api.post("/internal/automation-schedule/run-now/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["sent"], 1)
        lead.refresh_from_db()
        self.assertEqual(lead.nurture_status, "W1-Day3")

    @patch("email_outreach.services.email.SecureEmailService.send_secure_email", return_value=True)
    def test_does_not_send_leads_that_are_not_yet_due(self, mock_send):
        lead = make_lead(
            nurture_status="W1-Day3",
            last_email_sent_at=timezone.now() - datetime.timedelta(hours=1),
        )
        resp = self.client_api.post("/internal/automation-schedule/run-now/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["sent"], 0)
        lead.refresh_from_db()
        self.assertEqual(lead.nurture_status, "W1-Day3")
