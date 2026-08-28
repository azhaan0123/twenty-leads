"""
Views subpackage for email_outreach.
Re-exports Lead CRM views, CSV importer views, BigQuery sync, and SPA asset handlers.
"""
from .spa import index_view, assets_view
from .leads import (
    LeadListCreateAPIView,
    LeadDetailAPIView,
    LeadSendDripEmailAPIView,
    LeadUnsubscribeAPIView,
    DRIP_TEMPLATES
)
from .imports import LeadCSVImportAPIView
from .bigquery import LeadBigQuerySyncAPIView
from .reminders import SMTPTestAndSaveView
from .automation import AutomationScheduleView, AutomationRunNowView
from .metrics import KPIMetricsView

__all__ = [
    "index_view",
    "assets_view",
    "LeadListCreateAPIView",
    "LeadDetailAPIView",
    "LeadSendDripEmailAPIView",
    "LeadUnsubscribeAPIView",
    "DRIP_TEMPLATES",
    "LeadCSVImportAPIView",
    "LeadBigQuerySyncAPIView",
    "SMTPTestAndSaveView",
    "AutomationScheduleView",
    "AutomationRunNowView",
    "KPIMetricsView",
]
