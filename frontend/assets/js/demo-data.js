const DEFAULT_STATE = {
  themeAccent: 'indigo',
  userProfile: {
    name: 'Rafael Hummer',
    role: 'Ops Manager',
    email: 'rafael.hummer@heroes.example',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80',
    emailNotifs: true,
    desktopNotifs: true,
    weeklyDigest: true
  },
  notifications: [
    { id: 'n1', title: 'Marketing Campaign reached 86%', time: '12m ago', read: false, type: 'success' },
    { id: 'n2', title: 'CRM Platform flagged as At Risk', time: '1h ago', read: false, type: 'warning' },
    { id: 'n3', title: 'Sarah Lee completed Mobile App V2', time: '3h ago', read: true, type: 'info' }
  ],
  projects: [
    { id: 'p1', name: 'Website Redesign', owner: 'Sarah Jenkins', category: 'Design', status: 'In Progress', progress: 68, priority: 'High', deadline: '2026-04-22', description: 'Complete overhaul of the public marketing site with new Heroes design tokens.', totalTasks: 24, completedTasks: 16, blockedTasks: 2 },
    { id: 'p2', name: 'Mobile App V2', owner: 'Sarah Lee', category: 'Engineering', status: 'Completed', progress: 100, priority: 'Medium', deadline: '2026-03-30', description: 'Next-generation iOS & Android release with offline sync and push notifications.', totalTasks: 32, completedTasks: 32, blockedTasks: 0 },
    { id: 'p3', name: 'CRM Platform', owner: 'John Carter', category: 'Product', status: 'At Risk', progress: 42, priority: 'High', deadline: '2026-04-14', description: 'Internal customer pipeline automation and enterprise billing integration.', totalTasks: 19, completedTasks: 8, blockedTasks: 4 },
    { id: 'p4', name: 'Marketing Campaign', owner: 'Elena Rostova', category: 'Marketing', status: 'In Review', progress: 86, priority: 'Medium', deadline: '2026-04-10', description: 'Q2 marketing campaign planning and execution across paid & organic channels.', totalTasks: 28, completedTasks: 24, blockedTasks: 3 },
    { id: 'p5', name: 'Design System 3.0', owner: 'Marcus Chen', category: 'Design', status: 'In Progress', progress: 74, priority: 'Low', deadline: '2026-05-05', description: 'Unified Figma & Tailwind component library for all product squads.', totalTasks: 20, completedTasks: 15, blockedTasks: 1 },
    { id: 'p6', name: 'Security Audit Q2', owner: 'Priya Patel', category: 'Engineering', status: 'In Review', progress: 91, priority: 'Urgent', deadline: '2026-03-28', description: 'SOC2 Type II compliance verification and penetration testing remediation.', totalTasks: 15, completedTasks: 14, blockedTasks: 0 },
    { id: 'p7', name: 'Analytics Pipeline', owner: 'David Kim', category: 'Engineering', status: 'In Progress', progress: 55, priority: 'Medium', deadline: '2026-05-18', description: 'Real-time event ingestion and warehouse modeling for executive dashboards.', totalTasks: 22, completedTasks: 12, blockedTasks: 2 },
    { id: 'p8', name: 'Customer Portal', owner: 'Olivia Brooks', category: 'Product', status: 'Completed', progress: 100, priority: 'High', deadline: '2026-03-15', description: 'Self-serve client portal for invoices, tickets, and workspace analytics.', totalTasks: 18, completedTasks: 18, blockedTasks: 0 }
  ],
  tasks: [
    { id: 't1', title: 'Research competitor analysis', description: 'Analyze top 5 competitors in the market', stage: 'Backlog', priority: 'Medium', projectId: 'p4', assignee: 'Elena Rostova', comments: 3, attachments: 2, dueDate: '2026-03-15', overdue: false },
    { id: 't2', title: 'Audit legacy API endpoints', description: 'Document deprecated v1 REST endpoints', stage: 'Backlog', priority: 'Low', projectId: 'p3', assignee: 'John Carter', comments: 1, attachments: 1, dueDate: '2026-03-22', overdue: false },
    { id: 't3', title: 'Design homepage mockup', description: 'Create high-fidelity mockup for new homepage', stage: 'To Do', priority: 'High', projectId: 'p1', assignee: 'Marcus Chen', comments: 5, attachments: 3, dueDate: '2026-03-10', overdue: true },
    { id: 't4', title: 'Prepare Q2 ad creatives', description: 'Finalize social banners and video cuts', stage: 'To Do', priority: 'Medium', projectId: 'p4', assignee: 'Elena Rostova', comments: 4, attachments: 6, dueDate: '2026-03-18', overdue: false },
    { id: 't5', title: 'Write onboarding copy', description: 'Draft welcome emails and empty states', stage: 'To Do', priority: 'Low', projectId: 'p1', assignee: 'Olivia Brooks', comments: 2, attachments: 1, dueDate: '2026-03-25', overdue: false },
    { id: 't6', title: 'Implement user authentication', description: 'Build login and signup functionality', stage: 'In Progress', priority: 'Urgent', projectId: 'p3', assignee: 'David Kim', comments: 8, attachments: 3, dueDate: '2026-03-08', overdue: true },
    { id: 't7', title: 'Optimize mobile bundle size', description: 'Reduce JS payload by 30% using code splitting', stage: 'In Progress', priority: 'High', projectId: 'p2', assignee: 'Sarah Lee', comments: 6, attachments: 2, dueDate: '2026-03-19', overdue: false },
    { id: 't8', title: 'Configure SOC2 log retention', description: 'Enable 365-day immutable audit trails', stage: 'In Progress', priority: 'Urgent', projectId: 'p6', assignee: 'Priya Patel', comments: 4, attachments: 4, dueDate: '2026-03-12', overdue: true }
  ],
  events: [
    { id: 'e1', title: 'Q2 Marketing Kickoff', date: '2026-02-26', time: '10:00 AM', type: 'Meeting', projectId: 'p4', notes: 'Align on campaign KPIs and channel budget.' },
    { id: 'e2', title: 'Design Review: Homepage', date: '2026-02-26', time: '02:30 PM', type: 'Review', projectId: 'p1', notes: 'Walkthrough of high-fidelity Figma prototypes.' },
    { id: 'e3', title: 'CRM Sprint Demo', date: '2026-02-18', time: '11:00 AM', type: 'Milestone', projectId: 'p3', notes: 'Demo auth flow and pipeline board.' },
    { id: 'e4', title: 'Security Audit Sign-off', date: '2026-02-12', time: '04:00 PM', type: 'Deadline', projectId: 'p6', notes: 'Final review with external auditors.' },
    { id: 'e5', title: 'Mobile App V2 Release', date: '2026-02-24', time: '09:00 AM', type: 'Milestone', projectId: 'p2', notes: 'App Store & Play Store production push.' },
    { id: 'e6', title: 'All-Hands Workspace Sync', date: '2026-03-05', time: '01:00 PM', type: 'Meeting', projectId: 'p5', notes: 'Monthly company update and roadmap Q&A.' }
  ],
  team: [
    { id: 'm1', name: 'Rafael Hummer', role: 'Ops Manager', department: 'Operations', email: 'rafael@heroes.example', status: 'Active', tasksCount: 14, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80' },
    { id: 'm2', name: 'Sarah Lee', role: 'Lead Mobile Engineer', department: 'Engineering', email: 'sarah.lee@heroes.example', status: 'Active', tasksCount: 18, avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80' },
    { id: 'm3', name: 'John Carter', role: 'Staff Backend Engineer', department: 'Engineering', email: 'john.carter@heroes.example', status: 'Busy', tasksCount: 21, avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80' },
    { id: 'm4', name: 'Elena Rostova', role: 'Growth Marketing Lead', department: 'Marketing', email: 'elena@heroes.example', status: 'Active', tasksCount: 16, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80' },
    { id: 'm5', name: 'Marcus Chen', role: 'Principal UI Designer', department: 'Design', email: 'marcus@heroes.example', status: 'Active', tasksCount: 12, avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=160&q=80' },
    { id: 'm6', name: 'Priya Patel', role: 'Security Architect', department: 'Engineering', email: 'priya@heroes.example', status: 'Active', tasksCount: 15, avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=160&q=80' },
    { id: 'm7', name: 'David Kim', role: 'Data Engineer', department: 'Engineering', email: 'david.kim@heroes.example', status: 'Away', tasksCount: 11, avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=160&q=80' },
    { id: 'm8', name: 'Olivia Brooks', role: 'Product Manager', department: 'Product', email: 'olivia@heroes.example', status: 'Active', tasksCount: 13, avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=160&q=80' }
  ],
  tickets: [
    { id: 'tk1', subject: 'SSO SAML configuration for Okta', category: 'Security', priority: 'High', status: 'Open', updated: '2026-02-26' },
    { id: 'tk2', subject: 'Export CSV missing custom fields', category: 'Bug', priority: 'Medium', status: 'In Progress', updated: '2026-02-25' },
    { id: 'tk3', subject: 'Upgrade workspace to Enterprise tier', category: 'Billing', priority: 'Low', status: 'Resolved', updated: '2026-02-22' },
    { id: 'tk4', subject: 'Calendar webhook sync delay', category: 'Integration', priority: 'Urgent', status: 'Open', updated: '2026-02-26' }
  ]
};
