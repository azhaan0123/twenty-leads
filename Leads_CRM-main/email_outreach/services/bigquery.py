import logging
import datetime
from google.cloud import bigquery
from google.auth.exceptions import DefaultCredentialsError

logger = logging.getLogger(__name__)

TABLE_ID = "spry-optics-429007-h5.leads_generation_test.crm_leads"

class BigQueryCRMService:
    def __init__(self, table_id=TABLE_ID):
        self.table_id = table_id
        self._client = None

    @property
    def client(self):
        if self._client is None:
            try:
                self._client = bigquery.Client()
            except DefaultCredentialsError as e:
                logger.warning(f"BigQuery credentials not set: {e}")
                return None
            except Exception as e:
                logger.error(f"Failed to initialize BigQuery client: {e}")
                return None
        return self._client

    def format_lead_row(self, lead):
        def fmt_date(d):
            if not d:
                return None
            if isinstance(d, (datetime.date, datetime.datetime)):
                return d.isoformat()
            return str(d)

        def fmt_dt(dt):
            if not dt:
                return None
            if isinstance(dt, datetime.datetime):
                return dt.isoformat()
            return str(dt)

        extra_info_str = ""
        if lead.extra_data:
            if isinstance(lead.extra_data, dict):
                extra_info_str = " | ".join([f"{k}: {v}" for k, v in lead.extra_data.items()])
            else:
                extra_info_str = str(lead.extra_data)

        # Primary ID logic: prefer lead_ref_id if formatted, fallback to L001 format
        primary_id = str(lead.lead_ref_id or (f"L{lead.id:03d}" if lead.id else "L001"))

        return {
            "id": primary_id,
            "lead_ref_id": primary_id,
            "source_tab": lead.source_tab or "community",
            "first_name": lead.first_name or "",
            "last_name": lead.last_name or "",
            "sex": lead.sex or "",
            "city": lead.city or "",
            "phone": lead.phone or "",
            "email": lead.email or "",
            "how_they_found_us": lead.how_they_found_us or "",
            "initial_contact_date": fmt_date(lead.initial_contact_date),
            "nurture_status": lead.nurture_status or "W1-Day1",
            "date_added": fmt_date(lead.date_added),
            "last_email_sent_at": fmt_dt(lead.last_email_sent_at),
            "inquiry_type": lead.inquiry_type or "",
            "successful_contact": bool(lead.successful_contact),
            "sm_team_member": lead.sm_team_member or "",
            "notes": lead.notes or "",
            "additional_information": extra_info_str,
            "created_at": fmt_dt(getattr(lead, 'created_at', None)),
            "updated_at": fmt_dt(getattr(lead, 'updated_at', None)),
        }

    def sync_lead(self, lead):
        """Insert or stream update a single lead to BigQuery with row_ids deduplication."""
        client = self.client
        if not client:
            return False, "BigQuery client not authenticated. Set GOOGLE_APPLICATION_CREDENTIALS environment variable."

        row = self.format_lead_row(lead)
        insert_id = f"lead_{lead.lead_ref_id or lead.id}"
        try:
            errors = client.insert_rows_json(self.table_id, [row], row_ids=[insert_id])
            if errors:
                logger.error(f"BigQuery insert_rows_json errors for lead {lead.id}: {errors}")
                return False, f"BigQuery error: {errors}"
            logger.info(f"Successfully streamed lead {lead.id} ({lead.first_name}) to BigQuery {self.table_id}")
            return True, "Successfully synced to BigQuery"
        except Exception as e:
            logger.error(f"Failed to sync lead {lead.id} to BigQuery: {e}")
            return False, str(e)

    def sync_all_leads(self, leads_queryset):
        """Batch sync all leads in queryset to BigQuery with row_ids deduplication."""
        client = self.client
        if not client:
            return False, 0, "BigQuery client not authenticated."

        rows = [self.format_lead_row(l) for l in leads_queryset]
        row_ids = [f"lead_{l.lead_ref_id or l.id}" for l in leads_queryset]
        if not rows:
            return True, 0, "No leads to sync"

        try:
            errors = client.insert_rows_json(self.table_id, rows, row_ids=row_ids)
            if errors:
                return False, len(rows) - len(errors), f"BigQuery stream errors: {errors}"
            return True, len(rows), f"Successfully synced {len(rows)} leads to BigQuery"
        except Exception as e:
            return False, 0, str(e)

bq_service = BigQueryCRMService()
