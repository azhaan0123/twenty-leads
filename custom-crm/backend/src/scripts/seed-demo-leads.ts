import { dbRun, dbGet, dbAll, initDatabase } from '../db/database';
import { SequenceService } from '../services/sequence.service';
import { MetricsService } from '../services/metrics.service';

const DEMO_LEADS = [
  {
    first_name: 'Sarah',
    last_name: 'Jenkins',
    sex: 'Female',
    city: 'Richmond, VA',
    phone: '(804) 555-0142',
    email: 'sarah.jenkins@example.com',
    source_tab: 'community',
    how_they_found_us: 'Instagram Ad',
    nurture_status: 'W1-Day1',
    notes: 'Interested in pediatric coverage for 2 kids and wholesale labs.',
    successful_contact: 1,
  },
  {
    first_name: 'Marcus',
    last_name: 'Sterling',
    sex: 'Male',
    city: 'Charlottesville, VA',
    phone: '(434) 555-0198',
    email: 'marcus.sterling@apextech.com',
    source_tab: 'employer',
    how_they_found_us: 'Employer Benefits Fair',
    nurture_status: 'W1-Day3',
    notes: 'Apex Tech founder looking at DPC membership for 14 remote employees.',
    successful_contact: 1,
  },
  {
    first_name: 'Elena',
    last_name: 'Rostova',
    sex: 'Female',
    city: 'Fairfax, VA',
    phone: '(703) 555-0122',
    email: 'elena.rostova@gmail.com',
    source_tab: 'community',
    how_they_found_us: 'Google Search ("DPC near me")',
    nurture_status: 'W1-Day7',
    notes: 'Comparing with high deductible insurance plan. Sent pricing sheet.',
    successful_contact: 1,
  },
  {
    first_name: 'David',
    last_name: 'Chen',
    sex: 'Male',
    city: 'Roanoke, VA',
    phone: '(540) 555-0183',
    email: 'david.chen@roanokelaw.com',
    source_tab: 'community',
    how_they_found_us: 'Friend Referral (Dr. Miller)',
    nurture_status: 'W1-Day14',
    notes: 'Scheduled 15-min discovery call with practice coordinator.',
    successful_contact: 1,
  },
  {
    first_name: 'Amanda',
    last_name: 'Holloway',
    sex: 'Female',
    city: 'Winchester, VA',
    phone: '(540) 555-0167',
    email: 'amanda.holloway@valleyrealty.com',
    source_tab: 'community',
    how_they_found_us: 'Local Community Event',
    nurture_status: 'SIGNED_UP',
    notes: 'Completed online onboarding! First 60-min intake visit set for next Tuesday.',
    successful_contact: 1,
  },
  {
    first_name: 'Robert',
    last_name: 'Gallagher',
    sex: 'Male',
    city: 'Harrisonburg, VA',
    phone: '(540) 555-0111',
    email: 'robert.g@blueridgebuilders.org',
    source_tab: 'employer',
    how_they_found_us: 'Chamber of Commerce',
    nurture_status: 'SIGNED_UP',
    notes: 'Blue Ridge Builders group enrolled 8 staff members.',
    successful_contact: 1,
  },
];

const DEMO_TASKS = [
  {
    title: 'Review Marcus Sterling employer roster (14 staff)',
    description: 'Prepare custom B2B rate card and free generic pharmacy catalog.',
    due_date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    priority: 'HIGH',
    status: 'TODO',
    lead_ref_id: 'L002',
    lead_name: 'Marcus Sterling',
    assigned_to: 'Dr. Miller',
  },
  {
    title: 'Follow-up call with David Chen',
    description: 'Call (540) 555-0183 to discuss comprehensive annual physical & lab schedule.',
    due_date: new Date(Date.now() + 172800000).toISOString().split('T')[0],
    priority: 'URGENT',
    status: 'TODO',
    lead_ref_id: 'L004',
    lead_name: 'David Chen',
    assigned_to: 'Sarah (Care Coordinator)',
  },
  {
    title: 'Send welcome packet to Amanda Holloway',
    description: 'Mail welcome card and portal activation link.',
    due_date: new Date().toISOString().split('T')[0],
    priority: 'MEDIUM',
    status: 'DONE',
    lead_ref_id: 'L005',
    lead_name: 'Amanda Holloway',
    assigned_to: 'Intake Staff',
  },
  {
    title: 'Sync Blue Ridge Builders roster with BigQuery',
    description: 'Verify employee email validation and billing sync.',
    due_date: new Date(Date.now() + 259200000).toISOString().split('T')[0],
    priority: 'LOW',
    status: 'IN_PROGRESS',
    lead_ref_id: 'L006',
    lead_name: 'Robert Gallagher',
    assigned_to: 'Admin',
  },
];

const DEMO_NOTES = [
  {
    title: 'Family Pediatric Coverage Discussion',
    body: 'Sarah inquired about coverage for two toddlers (ages 2 and 4). Explained our unlimited acute visits and 24/7 direct provider text/call access. Sent vaccine and wholesale lab pricing.',
    lead_ref_id: 'L001',
    lead_name: 'Sarah Jenkins',
    author: 'Dr. Miller (Primary Provider)',
    is_pinned: 1,
  },
  {
    title: 'B2B Custom Healthcare Plan Proposal',
    body: 'Marcus runs Apex Tech with 14 remote employees across Virginia. Interested in pairing our DPC membership with a high-deductible catastrophic health plan to cut employer healthcare spend by 35%.',
    lead_ref_id: 'L002',
    lead_name: 'Marcus Sterling',
    author: 'Care Coordinator',
    is_pinned: 1,
  },
  {
    title: 'Initial Intake Visit Notes',
    body: 'Amanda enrolled today! Scheduled 60-minute comprehensive baseline visit for Tuesday at 10:00 AM. Requested past medical records from Winchester Medical Center.',
    lead_ref_id: 'L005',
    lead_name: 'Amanda Holloway',
    author: 'Intake Coordinator',
    is_pinned: 0,
  },
];

async function seed() {
  console.log('Seeding demo DPC leads, tasks, and notes...');
  await initDatabase();

  const today = new Date().toISOString().split('T')[0];
  const now = new Date().toISOString();

  // Seed Leads if empty
  const countObj = await dbGet<{ c: number }>('SELECT count(*) as c FROM leads');
  if ((countObj?.c || 0) === 0) {
    for (const lead of DEMO_LEADS) {
      const refId = await SequenceService.getNextRefId();
      await dbRun(
        `INSERT INTO leads (
          lead_ref_id, source_tab, first_name, last_name, sex, city, phone, email,
          how_they_found_us, initial_contact_date, nurture_status, date_added,
          successful_contact, notes, activities_json, extra_data, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          refId,
          lead.source_tab,
          lead.first_name,
          lead.last_name,
          lead.sex,
          lead.city,
          lead.phone,
          lead.email,
          lead.how_they_found_us,
          today,
          lead.nurture_status,
          today,
          lead.successful_contact,
          lead.notes,
          '[]',
          '{}',
          now,
          now,
        ]
      );
    }
  }

  // Seed Tasks
  const taskCount = await dbGet<{ c: number }>('SELECT count(*) as c FROM tasks');
  if ((taskCount?.c || 0) === 0) {
    for (const t of DEMO_TASKS) {
      await dbRun(
        `INSERT INTO tasks (title, description, due_date, priority, status, lead_ref_id, lead_name, assigned_to, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [t.title, t.description, t.due_date, t.priority, t.status, t.lead_ref_id, t.lead_name, t.assigned_to, now, now]
      );
    }
  }

  // Seed Notes
  const noteCount = await dbGet<{ c: number }>('SELECT count(*) as c FROM notes');
  if ((noteCount?.c || 0) === 0) {
    for (const n of DEMO_NOTES) {
      await dbRun(
        `INSERT INTO notes (title, body, lead_ref_id, lead_name, author, is_pinned, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [n.title, n.body, n.lead_ref_id, n.lead_name, n.author, n.is_pinned, now, now]
      );
    }
  }

  await MetricsService.recordDailySnapshot();
  console.log('Demo tasks and clinical notes seeded successfully.');
}

seed();
