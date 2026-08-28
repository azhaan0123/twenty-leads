from django.urls import path
from email_outreach.views import (
    LeadListCreateAPIView,
    LeadDetailAPIView,
    LeadCSVImportAPIView,
    LeadBigQuerySyncAPIView,
    LeadSendDripEmailAPIView,
    LeadUnsubscribeAPIView,
    SMTPTestAndSaveView,
    AutomationScheduleView,
    AutomationRunNowView,
    KPIMetricsView,
)

app_name = 'email_outreach'

urlpatterns = [
    # SMTP Configuration (internal authentication)
    path('internal/smtp/config/', SMTPTestAndSaveView.as_view(), name='smtp-config'),
    path('internal/automation-schedule/', AutomationScheduleView.as_view(), name='automation-schedule'),
    path('internal/automation-schedule/run-now/', AutomationRunNowView.as_view(), name='automation-run-now'),
    path('internal/metrics/kpis/', KPIMetricsView.as_view(), name='kpi-metrics'),

    # Lead CRM & Outreach Endpoints
    path('api/leads/', LeadListCreateAPIView.as_view(), name='lead-list-create'),
    path('api/leads/unsubscribe/', LeadUnsubscribeAPIView.as_view(), name='lead-unsubscribe'),
    path('api/leads/<int:pk>/', LeadDetailAPIView.as_view(), name='lead-detail'),
    path('api/leads/import/', LeadCSVImportAPIView.as_view(), name='lead-csv-import'),
    path('api/leads/sync-bigquery/', LeadBigQuerySyncAPIView.as_view(), name='lead-bigquery-sync'),
    path('api/leads/<int:pk>/send-drip/', LeadSendDripEmailAPIView.as_view(), name='lead-send-drip'),
]

