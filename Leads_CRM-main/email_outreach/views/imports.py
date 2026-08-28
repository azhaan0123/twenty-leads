import csv
import io
import datetime
import zipfile
import xml.etree.ElementTree as ET
import re
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from email_outreach.permissions import IsInternalService
from email_outreach.models import Lead
from email_outreach.utils import parse_csv_date, parse_csv_datetime, parse_csv_bool, normalize_phone, find_duplicate_lead

def col_to_index(col_str):
    exp = 0
    idx = 0
    for char in reversed(col_str):
        idx += (ord(char) - 64) * (26 ** exp)
        exp += 1
    return idx - 1

def parse_xlsx(file_obj):
    try:
        file_data = file_obj.read()
        file_bytes = io.BytesIO(file_data)
        
        with zipfile.ZipFile(file_bytes) as z:
            shared_strings = []
            try:
                with z.open('xl/sharedStrings.xml') as f:
                    tree = ET.parse(f)
                    root = tree.getroot()
                    for elem in root.iter():
                        tag_name = elem.tag.split('}')[-1]
                        if tag_name == 't':
                            shared_strings.append(elem.text or "")
            except KeyError:
                pass
            
            with z.open('xl/worksheets/sheet1.xml') as f:
                tree = ET.parse(f)
                root = tree.getroot()
                
            rows_dict = {}
            max_col_idx = 0
            row_counter = 0
            
            for elem in root.iter():
                tag_name = elem.tag.split('}')[-1]
                if tag_name == 'row':
                    row_counter += 1
                    row_num = int(elem.attrib.get('r', row_counter))
                    row_counter = row_num
                    rows_dict[row_num] = {}
                    
                    col_counter = 0
                    for cell in elem:
                        cell_tag = cell.tag.split('}')[-1]
                        if cell_tag == 'c':
                            ref = cell.attrib.get('r', '')
                            match = re.match(r'^([A-Z]+)', ref)
                            if match:
                                col_str = match.group(1)
                                col_idx = col_to_index(col_str)
                                col_counter = col_idx
                            else:
                                col_idx = col_counter
                            
                            max_col_idx = max(max_col_idx, col_idx)
                            col_counter += 1
                            
                            cell_type = cell.attrib.get('t', '')
                            val_elem = None
                            for child in cell:
                                child_tag = child.tag.split('}')[-1]
                                if child_tag == 'v':
                                    val_elem = child
                                    break
                            
                            t_elem = None
                            for child in cell:
                                child_tag = child.tag.split('}')[-1]
                                if child_tag == 't':
                                    t_elem = child
                                    break
                                if child_tag == 'is':
                                    for subchild in child:
                                        if subchild.tag.split('}')[-1] == 't':
                                            t_elem = subchild
                                            break
                            
                            val = ""
                            if cell_type == 's' and val_elem is not None:
                                try:
                                    idx = int(val_elem.text or "")
                                    val = shared_strings[idx]
                                    if val is None:
                                        val = ""
                                except (ValueError, IndexError):
                                    val = val_elem.text or ""
                            elif t_elem is not None:
                                val = t_elem.text or ""
                            elif val_elem is not None:
                                val = val_elem.text or ""
                                
                            rows_dict[row_num][col_idx] = val
                            
            results = []
            if rows_dict:
                max_row = max(rows_dict.keys())
                for r in range(1, max_row + 1):
                    row_data = []
                    row_cells = rows_dict.get(r, {})
                    for c in range(max_col_idx + 1):
                        row_data.append(row_cells.get(c, ""))
                    results.append(row_data)
            return results
    except Exception as e:
        raise ValueError(f"Failed parsing Excel file: {str(e)}")


class LeadCSVImportAPIView(APIView):
    permission_classes = [IsInternalService]

    def post(self, request, *args, **kwargs):
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({"error": "No file uploaded"}, status=status.HTTP_400_BAD_REQUEST)
        
        file_name = file_obj.name.lower() if file_obj.name else ""
        
        try:
            if file_name.endswith('.xlsx'):
                rows = parse_xlsx(file_obj)
            else:
                decoded_file = file_obj.read().decode('utf-8-sig')
                lines = decoded_file.splitlines()
                if not lines:
                    return Response({"error": "File is empty"}, status=status.HTTP_400_BAD_REQUEST)
                
                first_line = lines[0]
                delimiter = ','
                if ';' in first_line and first_line.count(';') > first_line.count(','):
                    delimiter = ';'
                elif '\t' in first_line and first_line.count('\t') > first_line.count(','):
                    delimiter = '\t'
                
                reader = csv.reader(lines, delimiter=delimiter)
                rows = list(reader)
        except Exception as e:
            return Response({"error": f"Failed to read file: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)
            
        if len(rows) < 2:
            return Response({"error": "CSV file must contain at least a header and one data row"}, status=status.HTTP_400_BAD_REQUEST)
            
        headers = [h.strip().lower() for h in rows[0]]
        
        def get_idx(candidates):
            for idx, h in enumerate(headers):
                for c in candidates:
                    if h == c:
                        return idx
            for idx, h in enumerate(headers):
                for c in candidates:
                    if c in h:
                        if c == 'lead' and 'id' in h:
                            continue
                        if c == 'name' and 'last' in h:
                            continue
                        return idx
            return -1
            
        lead_id_idx = get_idx(['lead id', 'lead_id', 'id'])
        source_tab_idx = get_idx(['source tab', 'source_tab', 'type', 'category'])
        first_name_idx = get_idx(['first name', 'first_name', 'name', 'first', 'lead', 'client', 'patient', 'customer'])
        last_name_idx = get_idx(['last name', 'last_name', 'last'])
        sex_idx = get_idx(['sex', 'gender'])
        city_idx = get_idx(['city', 'location'])
        phone_idx = get_idx(['phone', 'telephone', 'mobile', 'tel', 'cell'])
        email_idx = get_idx(['email', 'mail', 'e-mail'])
        found_idx = get_idx(['how they found us', 'how_they_found_us', 'found'])
        contact_date_idx = get_idx(['initial contact date', 'initial_contact_date', 'contact date', 'contact_date'])
        nurture_status_idx = get_idx(['nurture status', 'nurture_status', 'stage', 'status'])
        date_added_idx = get_idx(['date added', 'date_added', 'added'])
        last_email_idx = get_idx(['last email sent at', 'last_email_sent_at', 'last email', 'last_email_sent'])
        inquiry_idx = get_idx(['inquiry type', 'inquiry_type', 'inquiry'])
        contact_success_idx = get_idx(['successful contact?', 'successful contact', 'successful_contact', 'contacted'])
        sm_member_idx = get_idx(['sm team member', 'sm_team_member', 'owner', 'member'])
        notes_idx = get_idx(['notes', 'comments', 'note', 'comment'])
        
        mapped_indices = {
            lead_id_idx, source_tab_idx, first_name_idx, last_name_idx,
            sex_idx, city_idx, phone_idx, email_idx, found_idx,
            contact_date_idx, nurture_status_idx, date_added_idx,
            last_email_idx, inquiry_idx, contact_success_idx,
            sm_member_idx, notes_idx
        }
        mapped_indices.discard(-1)

        unmapped_columns = [
            str(rows[0][i]).strip() for i in range(len(rows[0]))
            if i not in mapped_indices and str(rows[0][i]).strip()
        ]

        inspect_only = str(request.data.get('inspect_only', '')).lower() in ('true', '1') or request.query_params.get('inspect') == 'true'
        if inspect_only:
            return Response({
                "inspect": True,
                "unmapped_columns": unmapped_columns,
                "total_rows": max(0, len(rows) - 1)
            }, status=status.HTTP_200_OK)

        merge_into_notes = str(request.data.get('merge_extra_into_notes', '')).lower() in ('true', '1')

        leads_created = 0
        duplicates_skipped = 0
        duplicate_examples = []
        seen_emails = set()
        seen_phones = set()
        now_str = datetime.datetime.now().strftime("%d %b %Y, %H:%M")

        for row in rows[1:]:
            if not row or not any(row):
                continue
                
            first_name = ""
            if first_name_idx != -1 and first_name_idx < len(row):
                first_name = row[first_name_idx].strip()
                
            if not first_name:
                continue
                
            last_name = ""
            if last_name_idx != -1 and last_name_idx < len(row):
                last_name = row[last_name_idx].strip()
                
            if not last_name and ' ' in first_name:
                parts = first_name.split(' ', 1)
                first_name = parts[0]
                last_name = parts[1]
                
            lead_id_val = row[lead_id_idx].strip() if (lead_id_idx != -1 and lead_id_idx < len(row)) else None
            source_tab_val = row[source_tab_idx].strip() if (source_tab_idx != -1 and source_tab_idx < len(row)) else "community"
            
            source_tab_clean = source_tab_val.lower()
            if "emp" in source_tab_clean or "biz" in source_tab_clean or "company" in source_tab_clean:
                source_tab_val = "employer"
            else:
                source_tab_val = "community"
                
            sex_val = row[sex_idx].strip() if (sex_idx != -1 and sex_idx < len(row)) else None
            city_val = row[city_idx].strip() if (city_idx != -1 and city_idx < len(row)) else None
            phone_val = row[phone_idx].strip() if (phone_idx != -1 and phone_idx < len(row)) else None
            email_val = row[email_idx].strip() if (email_idx != -1 and email_idx < len(row)) else None
            found_val = row[found_idx].strip() if (found_idx != -1 and found_idx < len(row)) else None

            # Skip rows that duplicate an existing lead, or another row already
            # imported earlier in this same file — checked against both the DB
            # and this batch's own seen emails/phones so far.
            email_norm = email_val.lower() if email_val else None
            phone_norm = normalize_phone(phone_val)
            is_duplicate = (
                (email_norm and email_norm in seen_emails) or
                (phone_norm and phone_norm in seen_phones) or
                ((email_val or phone_val) and find_duplicate_lead(email=email_val, phone=phone_val))
            )
            if is_duplicate:
                duplicates_skipped += 1
                if len(duplicate_examples) < 10:
                    duplicate_examples.append(f"{first_name} {last_name}".strip())
                continue


            contact_date_val = parse_csv_date(row[contact_date_idx]) if (contact_date_idx != -1 and contact_date_idx < len(row)) else None
            
            nurture_status_val = row[nurture_status_idx].strip() if (nurture_status_idx != -1 and nurture_status_idx < len(row)) else "W1-Day1"
            nurture_clean = nurture_status_val.replace(' ', '').replace('-', '').lower()
            
            # NOTE: day14 MUST be checked before day1/day7 because 'day1' is a
            # substring of 'day14' — checking day1 first would misclassify W1-Day14.
            if 'w1day14' in nurture_clean or 'day14' in nurture_clean:
                nurture_status_val = 'W1-Day14'
            elif 'w1day7' in nurture_clean or 'day7' in nurture_clean:
                nurture_status_val = 'W1-Day7'
            elif 'w1day3' in nurture_clean or 'day3' in nurture_clean:
                nurture_status_val = 'W1-Day3'
            elif 'w1day1' in nurture_clean or 'day1' in nurture_clean or 'cold' in nurture_clean:
                nurture_status_val = 'W1-Day1'
            elif 'signup' in nurture_clean or 'signed' in nurture_clean:
                nurture_status_val = 'SIGNED_UP'
            elif 'optout' in nurture_clean or 'opted' in nurture_clean or 'unsub' in nurture_clean:
                nurture_status_val = 'OPTED_OUT'
            elif 'nonresp' in nurture_clean or 'noresp' in nurture_clean:
                nurture_status_val = 'NON_RESPONSIVE'
            else:
                nurture_status_val = 'W1-Day1'
                
            date_added_val = parse_csv_date(row[date_added_idx]) if (date_added_idx != -1 and date_added_idx < len(row)) else None
            if not date_added_val:
                date_added_val = datetime.date.today()
                
            last_email_val = parse_csv_datetime(row[last_email_idx]) if (last_email_idx != -1 and last_email_idx < len(row)) else None
            inquiry_val = row[inquiry_idx].strip() if (inquiry_idx != -1 and inquiry_idx < len(row)) else None
            contact_success_val = parse_csv_bool(row[contact_success_idx]) if (contact_success_idx != -1 and contact_success_idx < len(row)) else False
            sm_member_val = row[sm_member_idx].strip() if (sm_member_idx != -1 and sm_member_idx < len(row)) else None
            notes_val = row[notes_idx].strip() if (notes_idx != -1 and notes_idx < len(row)) else None
            
            extra_dict = {}
            extra_notes_parts = []
            for idx, col_val in enumerate(row):
                if idx not in mapped_indices and idx < len(rows[0]):
                    col_name = str(rows[0][idx]).strip()
                    val_str = str(col_val).strip()
                    if col_name and val_str:
                        if merge_into_notes:
                            extra_notes_parts.append(f"{col_name}: {val_str}")
                        else:
                            extra_dict[col_name] = val_str
            
            if merge_into_notes and extra_notes_parts:
                extra_notes_str = " | ".join(extra_notes_parts)
                if notes_val:
                    notes_val = f"{notes_val}\n[Custom Info: {extra_notes_str}]"
                else:
                    notes_val = f"[Custom Info: {extra_notes_str}]"
            
            activities = [
                {
                    "type": "system",
                    "text": "Lead created",
                    "desc": f"Lead created via CSV import ({source_tab_val})",
                    "date": now_str
                }
            ]
            if last_email_val:
                email_date_str = last_email_val.strftime("%d %b %Y, %H:%M")
                activities.insert(0, {
                    "type": "email",
                    "text": "Email sent - EMAIL",
                    "desc": "Past drip email outreach",
                    "date": email_date_str
                })
                
            Lead.objects.create(
                lead_ref_id=lead_id_val,
                source_tab=source_tab_val,
                first_name=first_name,
                last_name=last_name,
                sex=sex_val,
                city=city_val,
                phone=phone_val,
                email=email_val,
                how_they_found_us=found_val,
                initial_contact_date=contact_date_val,
                nurture_status=nurture_status_val,
                date_added=date_added_val,
                last_email_sent_at=last_email_val,
                inquiry_type=inquiry_val,
                successful_contact=contact_success_val,
                sm_team_member=sm_member_val,
                notes=notes_val,
                activities_json=activities,
                extra_data=extra_dict
            )
            leads_created += 1
            if email_norm:
                seen_emails.add(email_norm)
            if phone_norm:
                seen_phones.add(phone_norm)

        detail = f"Successfully imported {leads_created} leads"
        if duplicates_skipped:
            detail += f", skipped {duplicates_skipped} duplicate(s) matching an existing email or phone number"

        return Response({
            "detail": detail,
            "duplicates_skipped": duplicates_skipped,
            "duplicate_examples": duplicate_examples,
            "debug": {
                "rows_parsed": len(rows),
                "headers": headers,
                "first_row_data": rows[1] if len(rows) > 1 else None,
                "mapped_indices": {
                    "lead_id_idx": lead_id_idx,
                    "first_name_idx": first_name_idx,
                    "last_name_idx": last_name_idx,
                    "email_idx": email_idx,
                    "phone_idx": phone_idx,
                    "source_tab_idx": source_tab_idx
                }
            }
        }, status=status.HTTP_201_CREATED)
