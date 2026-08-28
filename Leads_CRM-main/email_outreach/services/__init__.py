"""
Services subpackage for email_outreach.
"""
from .email import SecureEmailService, SMTPConfigurationError, SMTPTransientError
from .bigquery import BigQueryCRMService, bq_service, TABLE_ID
from .drip import send_drip_email_to_lead, run_due_drips, run_due_drips_if_scheduled, run_due_drips_now
from .metrics import get_kpi_metrics, take_snapshot, take_snapshot_if_scheduled

__all__ = [
    "SecureEmailService",
    "SMTPConfigurationError",
    "SMTPTransientError",
    "BigQueryCRMService",
    "bq_service",
    "TABLE_ID",
    "send_drip_email_to_lead",
    "run_due_drips",
    "run_due_drips_if_scheduled",
    "run_due_drips_now",
    "get_kpi_metrics",
    "take_snapshot",
    "take_snapshot_if_scheduled",
]
