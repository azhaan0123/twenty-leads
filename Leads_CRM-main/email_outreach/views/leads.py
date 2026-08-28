import logging
import datetime
from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from email_outreach.permissions import IsInternalService
from email_outreach.services import send_drip_email_to_lead
from email_outreach.models import Lead
from email_outreach.serializers import LeadSerializer
from email_outreach.utils import TokenService, find_duplicate_lead

logger = logging.getLogger(__name__)

# Automated/Manual Nurture Drip Templates configuration
DRIP_TEMPLATES = {
    'W1-Day1': {
        'subject': 'Welcome to Smartypants Medicine!',
        'body': (
            "Hi {{firstName}},\n\n"
            "Thanks for your interest in Smartypants Medicine. We wanted to say a quick hello and share a bit about what makes us different.\n\n"
            "We're a Direct Primary Care (DPC) practice. Think of it like Netflix, but for healthcare: a simple monthly membership that gives you unlimited visits and direct access to your provider through whatever channel works best for you, in office, telehealth, house call, phone, text, or email. No insurance billing, no copays, no surprise bills.\n\n"
            "Healthcare should feel personal and easy to access. No rushed visits or feeling lost in a system that doesn't truly know you. That's what we're building here.\n\n"
            "Want to talk it through before you decide? We offer a free 15-minute call to answer your questions and make sure we're a good fit. Just reply to this email or call (540) 692-6132 to schedule.\n\n"
            "Otherwise, we'll send a few short notes over the next couple weeks to share more about how DPC works.\n\n"
            "Warmly,\n"
            "The Smartypants Medicine Team"
        )
    },
    'W1-Day3': {
        'subject': 'How DPC saves you time and money',
        'body': (
            "Hi {{firstName}},\n\n"
            "We’re following up from earlier this week. Here's what a membership with Smartypants Medicine actually looks like in practice.\n\n"
            "Direct access to your provider: Reach your primary care provider by phone, text, email, or video, in addition to in-office and house call visits. No phone trees or portal messages disappearing into the void!\n\n"
            "Same-day or next-day visits when you need them: When something unexpected comes up, we have time to see you!\n\n"
            "No copays. Ever. Your monthly membership covers your visits, period.\n\n"
            "Free pharmacy program. Our pharmacy program includes over 95% of the most commonly prescribed generic medications in the US, completely free to our members. It also includes urgent care medications you can pick up at your local pharmacy for free. Think blood pressure meds, antibiotics, all the things you actually use.\n\n"
            "Wholesale pricing on labs. A few examples of what our members pay versus standard pricing:\n"
            "CBC: $6.50 vs $32\n"
            "Hemoglobin A1c: $12 vs $36\n"
            "Vitamin D: $20 vs $72\n"
            "TSH: $10 vs $59\n\n"
            "For most of our members, the math works out before they even count the time saved.\n\n"
            "We’re happy to answer your questions any time, just hit “reply”.\n\n"
            "Warmly,\n"
            "The Smartypants Medicine Team"
        )
    },
    'W1-Day7': {
        'subject': "Ready to enroll? Here's how it works!",
        'body': (
            "Hi {{firstName}},\n\n"
            "If you've been on the fence about joining Smartypants Medicine, this is the email to read!\n\n"
            "Getting started with us is as easy as 1,2,3:\n\n"
            "Enroll online. Complete our quick online enrollment at smartypantsmedicine.com (the Sign Up button at the top), and our team will reach out to welcome you and schedule your first visit.\n\n"
            "Meet your provider. A relaxed, one-hour comprehensive visit focused on prevention and whole-person care. You'll have plenty of time to talk through your health goals and build a long-term plan together.\n\n"
            "Enjoy personalized care. From that point forward, you have a primary care provider in your corner who knows you and is just a text or call away.\n\n"
            "That's it. No insurance forms, no copays, no surprise bills. The membership is month-to-month with no long-term contract, so there's no real risk in trying it out.\n\n"
            "Want to talk first? Our free 15-minute call is still open to you. Just reply to this email or call (540) 692-6132.\n\n"
            "Warmly,\n"
            "The Smartypants Medicine Team"
        )
    },
    'W1-Day14': {
        'subject': 'Last note from Smartypants Medicine',
        'body': (
            "Hi {{firstName}},\n\n"
            "This is the last note you'll get from us unless you reach out.\n\n"
            "We get it. Healthcare decisions take time, and the timing has to be right. If now isn't that moment, no pressure at all.\n\n"
            "When you're ready, we're here. You can reply to this email anytime, call (540) 692-6132, or visit smartypantsmedicine.com to learn more, schedule that free 15-minute call, or get Sign Up.\n\n"
            "In the meantime, take good care of yourself. Prevention really is the best medicine, and even small steps add up over time. If something changes or a question pops up, our inbox is always open.\n\n"
            "Warmly,\n"
            "The Smartypants Medicine Team"
        )
    }
}

class LeadListCreateAPIView(APIView):
    permission_classes = [IsInternalService]

    def get(self, request):
        leads = Lead.objects.all()
        serializer = LeadSerializer(leads, many=True)
        return Response(serializer.data)

    def post(self, request):
        data = request.data.copy()

        dup = find_duplicate_lead(email=data.get('email'), phone=data.get('phone'))
        if dup:
            dup_lead, matched_field = dup
            dup_name = f"{dup_lead.first_name} {dup_lead.last_name or ''}".strip()
            return Response(
                {"error": f"A lead with this {matched_field} already exists: {dup_name} ({dup_lead.lead_ref_id or dup_lead.id})."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if 'date_added' not in data or not data['date_added']:
            data['date_added'] = datetime.date.today().isoformat()

        # Auto-generate monotonic lead_ref_id if not provided
        if not data.get('lead_ref_id'):
            from email_outreach.models import LeadSequence
            data['lead_ref_id'] = LeadSequence.get_next_ref_id()
        
        if 'activities_json' not in data or not data['activities_json']:
            now_str = datetime.datetime.now().strftime("%d %b %Y, %H:%M")
            source = data.get('source_tab', 'MANUAL')
            data['activities_json'] = [
                {
                    "type": "system",
                    "text": "Lead created",
                    "desc": "Lead created manually by admin" if source == 'MANUAL' else f"Lead created via {source}",
                    "date": now_str
                }
            ]

        serializer = LeadSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LeadDetailAPIView(APIView):
    permission_classes = [IsInternalService]

    def get(self, request, pk):
        lead = get_object_or_404(Lead, pk=pk)
        serializer = LeadSerializer(lead)
        return Response(serializer.data)

    def patch(self, request, pk):
        lead = get_object_or_404(Lead, pk=pk)
        old_nurture = lead.nurture_status
        old_notes = lead.notes

        data = request.data.copy()

        if 'email' in data or 'phone' in data:
            dup = find_duplicate_lead(
                email=data.get('email', lead.email),
                phone=data.get('phone', lead.phone),
                exclude_pk=lead.pk
            )
            if dup:
                dup_lead, matched_field = dup
                dup_name = f"{dup_lead.first_name} {dup_lead.last_name or ''}".strip()
                return Response(
                    {"error": f"A lead with this {matched_field} already exists: {dup_name} ({dup_lead.lead_ref_id or dup_lead.id})."},
                    status=status.HTTP_400_BAD_REQUEST
                )

        serializer = LeadSerializer(lead, data=data, partial=True)
        if serializer.is_valid():
            updated_lead = serializer.save()
            
            new_nurture = updated_lead.nurture_status
            new_notes = updated_lead.notes
            
            activities = list(updated_lead.activities_json or [])
            now_str = datetime.datetime.now().strftime("%d %b %Y, %H:%M")
            
            activity_added = False
            if old_nurture != new_nurture:
                activities.insert(0, {
                    "type": "system",
                    "text": "Status updated",
                    "desc": f"Nurture status changed from {old_nurture} to {new_nurture}",
                    "date": now_str
                })
                activity_added = True
                
            if old_notes != new_notes:
                activities.insert(0, {
                    "type": "note",
                    "text": "Note added",
                    "desc": new_notes,
                    "date": now_str
                })
                activity_added = True
                
            if activity_added:
                updated_lead.activities_json = activities
                updated_lead.save(update_fields=['activities_json'])
                
            return Response(LeadSerializer(updated_lead).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def put(self, request, pk):
        return self.patch(request, pk)

    def delete(self, request, pk):
        lead = get_object_or_404(Lead, pk=pk)
        lead.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

def _attachments_from_request(request):
    """
    Converts any uploaded files (multipart field 'attachments') into the list
    of {filename, content, mimetype} dicts SecureEmailService expects. Not
    currently used by any drip template, but the send path supports it so an
    attachment can be added later without further backend changes.
    """
    files = request.FILES.getlist('attachments')
    if not files:
        return None
    return [
        {
            "filename": f.name,
            "content": f.read(),
            "mimetype": f.content_type or "application/octet-stream",
        }
        for f in files
    ]


class LeadSendDripEmailAPIView(APIView):
    permission_classes = [IsInternalService]

    def post(self, request, pk, *args, **kwargs):
        lead = get_object_or_404(Lead, pk=pk)
        template_name = request.data.get('template_name')
        custom_subject = request.data.get('subject')
        custom_body = request.data.get('body')
        attachments = _attachments_from_request(request)

        success, detail = send_drip_email_to_lead(
            lead,
            template_name=template_name,
            attachments=attachments,
            custom_subject=custom_subject,
            custom_body=custom_body
        )

        if success:
            lead.refresh_from_db()
            return Response(LeadSerializer(lead).data)

        status_code = status.HTTP_500_INTERNAL_SERVER_ERROR if 'SMTP' in detail else status.HTTP_400_BAD_REQUEST
        return Response({"error": detail}, status=status_code)


from django.http import HttpResponse
from rest_framework.permissions import AllowAny

class LeadUnsubscribeAPIView(APIView):
    """Public endpoint for patients clicking the unsubscribe link in drip emails."""
    permission_classes = [AllowAny]

    def get(self, request, *args, **kwargs):
        token = request.query_params.get('token')
        if not token:
            return HttpResponse(
                "<h2>Invalid Request</h2><p>Missing or malformed unsubscribe link.</p>",
                status=400,
                content_type="text/html"
            )

        payload = TokenService.validate_token(token)
        if not payload:
            return HttpResponse(
                "<h2>Link Expired or Invalid</h2><p>This unsubscribe link is no longer valid. Please contact us directly to be removed from future emails.</p>",
                status=400,
                content_type="text/html"
            )

        lead = Lead.objects.filter(pk=payload.get('patient_reference_id')).first()

        if lead:
            now_str = datetime.datetime.now().strftime("%d %b %Y, %H:%M")
            lead.nurture_status = 'OPTED_OUT'
            activities = list(lead.activities_json or [])
            activities.insert(0, {
                "type": "system",
                "text": "Unsubscribed",
                "desc": "Patient clicked unsubscribe link in email",
                "date": now_str,
            })
            lead.activities_json = activities
            lead.save()

        html_content = """
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <title>Unsubscribed — Smartypants Medicine</title>
            <style>
                body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f0f4f8; color: #0f172a; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
                .card { background: white; border-radius: 12px; padding: 40px; text-align: center; max-width: 440px; box-shadow: 0 10px 25px rgba(0,0,0,0.08); }
                h1 { color: #1b365d; font-size: 22px; margin-bottom: 12px; }
                p { color: #64748b; font-size: 14.5px; line-height: 1.5; margin: 0; }
                .checkmark { font-size: 48px; margin-bottom: 16px; }
            </style>
        </head>
        <body>
            <div class="card">
                <div class="checkmark">✅</div>
                <h1>You have been unsubscribed</h1>
                <p>You will no longer receive nurture outreach emails from Smartypants Medicine.</p>
            </div>
        </body>
        </html>
        """
        return HttpResponse(html_content, content_type="text/html")

