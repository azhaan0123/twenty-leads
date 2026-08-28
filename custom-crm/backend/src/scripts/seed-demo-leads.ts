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
  {
    first_name: 'Patricia',
    last_name: 'Vance',
    sex: 'Female',
    city: 'Blacksburg, VA',
    phone: '(540) 555-0155',
    email: 'pvance@vanceconsulting.net',
    source_tab: 'community',
    how_they_found_us: 'Podcast Sponsorship',
    nurture_status: 'NON_RESPONSIVE',
    notes: 'Reached out 3 times without answer.',
    successful_contact: 0,
  },
  {
    first_name: 'James',
    last_name: 'O\'Connor',
    sex: 'Male',
    city: 'Lynchburg, VA',
    phone: '(434) 555-0177',
    email: 'joconnor@gmail.com',
    source_tab: 'community',
    how_they_found_us: 'Facebook Group',
    nurture_status: 'OPTED_OUT',
    notes: 'Moved to North Carolina.',
    successful_contact: 1,
  },
];

async function seed() {
  console.log('Seeding demo DPC leads...');
  await initDatabase();

  const countObj = await dbGet<{ c: number }>('SELECT count(*) as c FROM leads');
  if ((countObj?.c || 0) > 2) {
    console.log(`Database already has ${countObj?.c} leads. Skipping seed.`);
    return;
  }

  const today = new Date().toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  // Seed historical snapshot for yesterday so KPI delta badges show authentic day-over-day metrics
  await dbRun(
    `INSERT OR REPLACE INTO lead_metrics_snapshots (snapshot_date, total_leads, community_leads, employer_leads, signed_up_leads)
     VALUES (?, ?, ?, ?, ?)`,
    [yesterday, 6, 4, 2, 1]
  );

  for (const lead of DEMO_LEADS) {
    const refId = await SequenceService.getNextRefId();
    const now = new Date().toISOString();
    const dateDisplay = new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    const activities = [
      {
        type: 'system',
        text: 'Lead created',
        desc: `Inquired via ${lead.how_they_found_us}`,
        date: dateDisplay,
      },
    ];

    if (lead.nurture_status === 'SIGNED_UP') {
      activities.unshift({
        type: 'status_change',
        text: 'Enrolled in Membership',
        desc: 'Patient completed sign-up and intake forms',
        date: dateDisplay,
      });
    }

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
        JSON.stringify(activities),
        JSON.stringify({ practice_location: 'Winchester Medical Center', preferred_contact: 'Email' }),
        now,
        now,
      ]
    );

    console.log(`Seeded lead: ${refId} (${lead.first_name} ${lead.last_name})`);
  }

  // Record today's snapshot
  await MetricsService.recordDailySnapshot();
  console.log('Demo leads and metrics seeded successfully.');
}

seed();
