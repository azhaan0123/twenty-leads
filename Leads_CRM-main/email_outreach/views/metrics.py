from rest_framework.views import APIView
from rest_framework.response import Response

from email_outreach.permissions import IsInternalService
from email_outreach.services.metrics import get_kpi_metrics


class KPIMetricsView(APIView):
    """Live lead counts plus % change vs. last night's snapshot, for the KPI cards."""
    permission_classes = [IsInternalService]

    def get(self, request, *args, **kwargs):
        return Response(get_kpi_metrics())
