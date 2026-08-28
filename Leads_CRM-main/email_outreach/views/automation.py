from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from email_outreach.permissions import IsInternalService
from email_outreach.models import AutomationSchedule
from email_outreach.serializers import AutomationScheduleSerializer
from email_outreach.services.drip import run_due_drips_now


class AutomationScheduleView(APIView):
    """Lets an internal caller read or change what time of day the automated drip job runs."""
    permission_classes = [IsInternalService]

    def get(self, request, *args, **kwargs):
        schedule = AutomationSchedule.get_solo(job_key='drip_email')
        return Response(AutomationScheduleSerializer(schedule).data)

    def patch(self, request, *args, **kwargs):
        schedule = AutomationSchedule.get_solo(job_key='drip_email')
        serializer = AutomationScheduleSerializer(schedule, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(AutomationScheduleSerializer(schedule).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AutomationRunNowView(APIView):
    """
    'Send All' manual trigger: runs the same due-lead logic as the scheduled
    job immediately, without waiting for run_at_time. Still respects each
    lead's stage gaps — never force-sends to leads that aren't actually due.
    """
    permission_classes = [IsInternalService]

    def post(self, request, *args, **kwargs):
        result = run_due_drips_now()
        return Response(result, status=status.HTTP_200_OK)
