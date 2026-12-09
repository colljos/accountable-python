// Sample data shared by the three mockups. Today is Wednesday 9 December 2026.
// Figures agree with each other: tiles, charts, funnel and board all tell one story.
window.ACC = (() => {
  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const money = (n) => usd.format(n);
  const trim = (s) => s.replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
  const moneyShort = (n) =>
    n >= 1e6 ? '$' + trim((n / 1e6).toFixed(2)) + 'M' : n >= 1e3 ? '$' + trim((n / 1e3).toFixed(1)) + 'K' : '$' + n;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const revenueWon = [62000, 88500, 41000, 126000, 97500, 143000, 72000, 118500, 134000, 96000, 167500, 72500];
  const dealsWon = [2, 3, 1, 3, 2, 3, 2, 3, 3, 2, 4, 2];
  const dealsAdded = [5, 6, 5, 7, 6, 8, 6, 7, 8, 8, 9, 3];

  // Stage colours follow spec.md section 3.5.
  const stages = [
    { key: 'new', name: 'New', color: '#06D6A0', chip: '#06D6A0', chipInk: '#073B4C', count: 12, value: 486000, prob: 5 },
    { key: 'qualified', name: 'Qualified', color: '#FFC145', chip: '#FFC145', chipInk: '#073B4C', count: 10, value: 512500, prob: 20 },
    { key: 'proposal', name: 'Proposal', color: '#F78C6B', chip: '#F78C6B', chipInk: '#073B4C', count: 10, value: 618000, prob: 40 },
    { key: 'negotiation', name: 'Negotiation', color: '#118AB2', chip: '#0E7396', chipInk: '#FFFFFF', count: 8, value: 544000, prob: 70 },
    { key: 'won', name: 'Won', color: '#073B4C', chip: '#073B4C', chipInk: '#FFFFFF', count: 9, value: 412000, prob: 100, closed: true },
    { key: 'lost', name: 'Lost', color: '#CDD8DB', chip: '#CDD8DB', chipInk: '#073B4C', count: 4, value: 186500, prob: 0, closed: true },
  ];
  stages.forEach((s) => (s.expected = Math.round((s.value * s.prob) / 100)));
  const open = stages.filter((s) => !s.closed);
  const openValue = open.reduce((a, s) => a + s.value, 0); // 2,160,500
  const openExpected = open.reduce((a, s) => a + s.expected, 0); // 754,800
  const openCount = open.reduce((a, s) => a + s.count, 0); // 40

  // Deals added in the last 12 months that reached each stage.
  const funnel = [
    { name: 'New', color: '#06D6A0', value: 3980000, count: 78 },
    { name: 'Qualified', color: '#FFC145', value: 3050000, count: 58 },
    { name: 'Proposal', color: '#F78C6B', value: 2410000, count: 44 },
    { name: 'Negotiation', color: '#118AB2', value: 1840000, count: 35 },
    { name: 'Won', color: '#073B4C', value: 1064000, count: 24 },
  ];
  funnel.forEach((f, i) => (f.carried = i ? Math.round((f.value / funnel[i - 1].value) * 100) : null));

  const kpis = {
    wonThisMonth: 72500, wonThisMonthDeals: 2, wonLastMonth: 167500,
    openValue, openExpected, openCount,
    followUpsDue: 20, followUpsOverdue: 8,
    wonLast12: revenueWon.reduce((a, b) => a + b, 0), // 1,218,500
    dealsWonLast12: dealsWon.reduce((a, b) => a + b, 0),
  };

  const followUps = {
    overdue: [
      { type: 'call', text: 'Chase the signed statement of work', on: 'Phase 2 rollout', org: 'Harbourline Logistics', kind: 'deal', due: '30 Nov', label: '9 days overdue' },
      { type: 'email', text: 'Send revised retainer pricing', on: 'Priya Shah', org: 'Quayside Finance', kind: 'contact', due: '3 Dec', label: '6 days overdue' },
      { type: 'call', text: 'Agree dates for the discovery workshop', on: 'Patient portal discovery', org: 'Fernhill Health', kind: 'deal', due: '5 Dec', label: '4 days overdue' },
      { type: 'note', text: 'Check budget sign-off after the board meeting', on: 'Marcus Bell', org: 'Kestrel Manufacturing', kind: 'contact', due: '7 Dec', label: '2 days overdue' },
    ],
    overdueMore: 4,
    upcoming: [
      { type: 'call', text: 'Answer questions on the proposal', on: 'Loyalty app rebuild', org: 'Oakridge Retail', kind: 'deal', due: 'Today', label: 'Today' },
      { type: 'email', text: 'Send the contract draft', on: 'Data platform retainer', org: 'Quayside Finance', kind: 'deal', due: 'Thu 10 Dec', label: 'Thu 10 Dec' },
      { type: 'call', text: 'Introductory call with the new CFO', on: 'Hana Okafor', org: 'Ravensworth Bank', kind: 'contact', due: 'Fri 11 Dec', label: 'Fri 11 Dec' },
      { type: 'note', text: 'Prepare pricing options before the review', on: 'LMS migration', org: 'Brightwater Education', kind: 'deal', due: 'Mon 14 Dec', label: 'Mon 14 Dec' },
    ],
    upcomingMore: 8,
  };

  const recent = [
    { type: 'stage', title: 'Moved Loyalty app rebuild from Proposal to Negotiation', sub: 'Oakridge Retail', when: 'Today, 14:05' },
    { type: 'call', title: 'Call with Priya Shah', sub: 'Walked through the retainer options. Wants the pricing in writing.', when: 'Today, 11:40' },
    { type: 'email', title: 'Email to Tom Reyes', sub: 'Sent the case study on the Corvid Systems rebuild.', when: 'Today, 09:15' },
    { type: 'stage', title: 'Moved Warehouse analytics from Negotiation to Won', sub: 'Harbourline Logistics', when: 'Yesterday, 16:30' },
    { type: 'note', title: 'Note on Patient portal discovery', sub: 'Their IT lead joins the next call. Security review needed before sign-off.', when: 'Yesterday, 15:10' },
    { type: 'call', title: 'Call with Elena Marsh', sub: 'Interested in a content retainer from February.', when: 'Mon 7 Dec, 10:20' },
  ];

  const c = (name, org, value, close, contact, late) => ({ name, org, value, close, contact, late });
  const board = {
    new: [
      c('Brand refresh', 'Tidemark Foods', 18000, '29 Jan 2027', 'EM'),
      c('Data warehouse audit', 'Ravensworth Bank', 42000, '12 Feb 2027', 'HO'),
      c('Booking site redesign', 'Westgate Hospitality', 36500, '26 Feb 2027', 'LB'),
      c('Analytics retainer', 'Copperleaf Pharma', 60000, '15 Mar 2027', 'DK'),
      c('Staff intranet', 'Aldermoor College', 24000, '5 Mar 2027', null),
      c('Route planning pilot', 'Stonegate Freight', 31000, '19 Feb 2027', 'JW'),
      c('Customer survey platform', 'Marlow & Finch', 15500, '2 Apr 2027', 'AP'),
    ],
    qualified: [
      c('Mobile check-in app', 'Larchmont Hotels', 46500, '1 Dec 2026', 'RN', 8),
      c('Claims workflow review', 'Sablewood Insurance', 54000, '22 Jan 2027', 'GT'),
      c('Supplier portal', 'Kestrel Manufacturing', 78000, '4 Feb 2027', 'MB'),
      c('Clinic scheduling pilot', 'Juniper Clinics', 38000, '29 Jan 2027', 'SA'),
      c('SEO retainer', 'Marlow & Finch', 30000, '18 Jan 2027', 'AP'),
      c('Treasury dashboards', 'Quayside Finance', 66000, '26 Feb 2027', 'PS'),
    ],
    proposal: [
      c('Fleet tracking dashboard', 'Stonegate Freight', 48000, '27 Nov 2026', 'JW', 12),
      c('Patient portal discovery', 'Fernhill Health', 65000, '18 Dec 2026', 'CV'),
      c('Pricing engine', 'Pinecrest Software', 110000, '8 Jan 2027', 'TR'),
      c('LMS migration', 'Brightwater Education', 92000, '15 Jan 2027', 'NI'),
      c('Content retainer', 'Tidemark Foods', 28000, '22 Jan 2027', 'EM'),
      c('Menu ordering app', 'Westgate Hospitality', 57000, '5 Feb 2027', 'LB'),
    ],
    negotiation: [
      c('Phase 2 rollout', 'Harbourline Logistics', 72000, '4 Dec 2026', 'OF', 5),
      c('Loyalty app rebuild', 'Oakridge Retail', 124000, '18 Dec 2026', 'KM'),
      c('Data platform retainer', 'Quayside Finance', 96000, '23 Dec 2026', 'PS'),
      c('Plant IoT integration', 'Halden Engineering', 138000, '14 Jan 2027', 'BH'),
      c('Risk reporting suite', 'Bluefin Analytics', 54000, '29 Jan 2027', 'YZ'),
      c('Lab results portal', 'Juniper Clinics', 32000, '21 Jan 2027', 'SA'),
    ],
    won: [
      c('Warehouse analytics', 'Harbourline Logistics', 48000, '8 Dec 2026', 'OF'),
      c('Website rebuild', 'Corvid Systems', 24500, '3 Dec 2026', 'IL'),
      c('Claims portal', 'Sablewood Insurance', 64000, '24 Nov 2026', 'GT'),
      c('Training platform', 'Aldermoor College', 41500, '17 Nov 2026', 'FD'),
      c('Hotel booking engine', 'Larchmont Hotels', 38000, '10 Nov 2026', 'RN'),
      c('Store analytics', 'Oakridge Retail', 24000, '3 Nov 2026', 'KM'),
    ],
    lost: [
      c('CRM integration', 'Pinecrest Software', 58000, '20 Nov 2026', 'TR'),
      c('Event microsite', 'Westgate Hospitality', 14500, '2 Nov 2026', 'LB'),
      c('Factory scheduling', 'Halden Engineering', 82000, '21 Oct 2026', 'BH'),
      c('Investor portal', 'Ravensworth Bank', 32000, '30 Sep 2026', 'HO'),
    ],
  };

  return { money, moneyShort, months, revenueWon, dealsWon, dealsAdded, stages, open, funnel, kpis, followUps, recent, board };
})();
