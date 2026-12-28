/* ==========================================================================
   FINMATE – Workspace Data Schema
   Consistent structure shared by Web Planner, PDF Export, and Excel Export
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const SCHEMA_VERSION = 1;

  function createEmptyWorkspace(options) {
    const opts = options || {};
    const now = new Date().toISOString();
    const today = Finmate.Helpers.todayISO();

    return {
      schemaVersion: SCHEMA_VERSION,
      workspaceId: opts.workspaceId || Finmate.Helpers.generateId('ws'),
      familyCode: opts.familyCode || Finmate.Helpers.generateFamilyCode(),
      createdAt: now,
      updatedAt: now,
      settings: {
        currency: 'IDR',
        locale: 'id-ID',
        storageMode: 'local'
      },
      familyIdentity: {
        familyName: opts.familyName || 'Keluarga Kami',
        planningStartDate: opts.planningStartDate || today,
        husband: {
          name: opts.husbandName || '',
          birthDate: '',
          occupation: '',
          contact: ''
        },
        wife: {
          name: opts.wifeName || '',
          birthDate: '',
          occupation: '',
          contact: ''
        },
        children: [],
        values: [],
        vision: '',
        mission: ''
      },
      visionBoard: [],
      goals: [],
      financial: {
        monthlyIncomeTarget: 0,
        items: []
      },
      assets: [],
      educationFund: [],
      worshipTravel: [],
      actionPlans: [],
      evaluations: [],
      quickPlanning: {
        completedAt: null,
        dreams: ['', '', ''],
        financialTargets: [
          { title: '', amount: 0 },
          { title: '', amount: 0 },
          { title: '', amount: 0 }
        ],
        mainPriority: '',
        actionThisWeek: ''
      },
      activities: [
        {
          id: Finmate.Helpers.generateId('act'),
          actor: opts.actor || 'Keluarga',
          message: 'Workspace keluarga FINMATE dibuat.',
          createdAt: now
        }
      ]
    };
  }

  function createDemoWorkspace() {
    const ws = createEmptyWorkspace({
      workspaceId: 'ws_demo_finmate',
      familyCode: 'FM-DEMO01',
      familyName: 'Keluarga Pratama',
      husbandName: 'Raka Pratama',
      wifeName: 'Nadia Larasati',
      planningStartDate: '2026-01-01',
      actor: 'Raka & Nadia'
    });

    ws.familyIdentity.husband = {
      name: 'Raka Pratama',
      birthDate: '1993-05-14',
      occupation: 'Product Manager',
      contact: 'raka@contoh.id'
    };
    ws.familyIdentity.wife = {
      name: 'Nadia Larasati',
      birthDate: '1995-08-22',
      occupation: 'Desainer Interior',
      contact: 'nadia@contoh.id'
    };
    ws.familyIdentity.children = [
      {
        id: 'child_demo_1',
        name: 'Alya Pratama',
        birthDate: '2022-03-10',
        educationLevel: 'PAUD / TK'
      }
    ];
    ws.familyIdentity.values = ['Amanah', 'Transparansi', 'Syukur', 'Bertumbuh Bersama'];
    ws.familyIdentity.vision =
      'Membangun rumah tangga yang hangat, mandiri secara finansial, dan memberi manfaat bagi keluarga besar serta lingkungan.';
    ws.familyIdentity.mission =
      'Mengelola keuangan secara terbuka setiap bulan, menyiapkan pendidikan terbaik untuk anak, serta meluangkan waktu berkualitas dan ibadah bersama.';

    ws.goals = [
      {
        id: 'goal_demo_1',
        period: '1_year',
        title: 'Dana Darurat 6 Bulan Pengeluaran',
        category: 'Keuangan',
        description: 'Cadangan likuid untuk keamanan keluarga.',
        targetAmount: 60000000,
        currentAmount: 42000000,
        deadline: '2027-06-30',
        priority: 'Tinggi',
        responsible: 'Suami & Istri',
        actionSteps: ['Sisihkan Rp 3.000.000 setiap awal bulan'],
        status: 'in_progress'
      },
      {
        id: 'goal_demo_2',
        period: '3_years',
        title: 'DP Rumah Impian Keluarga',
        category: 'Rumah & Aset',
        description: 'Uang muka rumah 2 kamar di lingkungan ramah anak.',
        targetAmount: 150000000,
        currentAmount: 55000000,
        deadline: '2029-01-01',
        priority: 'Tinggi',
        responsible: 'Suami & Istri',
        actionSteps: ['Alokasi bonus tahunan ke rekening khusus'],
        status: 'in_progress'
      },
      {
        id: 'goal_demo_3',
        period: '1_year',
        title: 'Pelunasan Cicilan Elektronik',
        category: 'Keuangan',
        description: 'Bebas cicilan konsumtif jangka pendek.',
        targetAmount: 12000000,
        currentAmount: 12000000,
        deadline: '2026-10-01',
        priority: 'Sedang',
        responsible: 'Suami',
        actionSteps: ['Lunas lebih awal'],
        status: 'completed'
      }
    ];

    ws.activities = [
      {
        id: 'act_demo_1',
        actor: 'Nadia (Istri)',
        message: 'Memperbarui visi dan nilai utama keluarga.',
        createdAt: new Date(Date.now() - 1000 * 60 * 45).toISOString()
      },
      {
        id: 'act_demo_2',
        actor: 'Raka (Suami)',
        message: 'Menambahkan target Dana Darurat 6 Bulan.',
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString()
      }
    ];

    return ws;
  }

  Finmate.Schema = {
    SCHEMA_VERSION,
    createEmptyWorkspace,
    createDemoWorkspace
  };
})(window);
