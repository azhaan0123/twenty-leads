import re
import datetime
from rest_framework import serializers
from .models import AutomationSchedule, ClientSMTPConfig, Lead

class ClientSMTPConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClientSMTPConfig
        fields = [
            'client_id', 'clinic_name', 'from_address', 'host', 'port', 'username', 
            'password', 'use_ssl', 'is_active'
        ]
        extra_kwargs = {'password': {'write_only': True}}


class LeadSerializer(serializers.ModelSerializer):
    last_name = serializers.CharField(required=True, allow_blank=False, allow_null=False)

    class Meta:
        model = Lead
        fields = '__all__'

    def validate_first_name(self, value):
        if not value or not str(value).strip():
            raise serializers.ValidationError("First name is required.")
        val_str = str(value).strip()
        if not re.match(r'^[a-zA-Z\s]+$', val_str):
            raise serializers.ValidationError("First name can only contain letter characters (no numbers, symbols, or emojis).")
        return val_str

    def validate_last_name(self, value):
        if not value or not str(value).strip():
            raise serializers.ValidationError("Last name is required.")
        val_str = str(value).strip()
        if not re.match(r'^[a-zA-Z\s]+$', val_str):
            raise serializers.ValidationError("Last name can only contain letter characters (no numbers, symbols, or emojis).")
        return val_str

    def validate_phone(self, value):
        if not value:
            return value
        val_str = str(value).strip()
        if not val_str:
            return val_str
        digits = re.sub(r'\D', '', val_str)
        if len(digits) < 7 or len(digits) > 10:
            raise serializers.ValidationError("Please enter a valid phone number with a maximum of 10 digits (7 to 10 digits).")
        # Ensure it contains standard phone characters only (+, -, (, ), spaces, dots, digits)
        if not re.match(r'^[0-9+\-().\s]+$', val_str):
            raise serializers.ValidationError("Phone number contains invalid characters.")
        return val_str


class AutomationScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = AutomationSchedule
        fields = ['run_at_time', 'time_zone', 'last_run_at']
        read_only_fields = ['last_run_at']

    def validate_run_at_time(self, value):
        if value is None:
            raise serializers.ValidationError("Run time is required.")
        # If passed as string or time, verify hours (0-23) and minutes (0-59)
        if isinstance(value, str):
            parts = value.strip().split(':')
            if len(parts) < 2:
                raise serializers.ValidationError("Invalid time format. Please provide HH:MM between 00:00 and 23:59.")
            try:
                h, m = int(parts[0]), int(parts[1])
                s = int(parts[2]) if len(parts) > 2 else 0
                if not (0 <= h <= 23 and 0 <= m <= 59 and 0 <= s <= 59):
                    raise serializers.ValidationError("Invalid time bounds. Hours must be 00-23 and minutes 00-59.")
            except ValueError:
                raise serializers.ValidationError("Invalid time format. Please provide HH:MM between 00:00 and 23:59.")
        return value
