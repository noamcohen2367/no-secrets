import React, { useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button, Input, Result, Select, Spin, Table, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ClockCircleOutlined,
  DownloadOutlined,
  EyeOutlined,
  FileTextOutlined,
  PlusOutlined,
  SearchOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useAuth } from '../contexts/AuthContext';
import { useRequests } from '../hooks/useRequests';
import { exportToCsv } from '../utils/exportCsv';
import {
  CHECK_STATUSES,
  TERMINAL_STATUSES,
  URGENCIES,
  type CheckStatus,
  type NoSecretsRequest,
  type OrgGroup,
  type Urgency,
} from '../types/noSecrets';

// ─── Status badge config ──────────────────────────────────────────────────────

const STATUS_CLASS: Record<CheckStatus, string> = {
  'טרם תוחקר': 'req-badge req-badge--inprogress',
  'תוחקר': 'req-badge req-badge--inprogress',
  'המלצה להכשר': 'req-badge req-badge--recommended',
  'מורחב עד תום בדיקה': 'req-badge req-badge--extended',
  'אישור ראשוני': 'req-badge req-badge--recommended',
  'הכשר סופי': 'req-badge req-badge--cleared',
  'הסרת מועמדות': 'req-badge req-badge--removed',
  'פתיחה שגויה': 'req-badge req-badge--invalid',
};

const STATUS_SHORT: Record<CheckStatus, string> = {
  'טרם תוחקר': 'טרם תוחקר',
  'תוחקר': 'תוחקר',
  'המלצה להכשר': 'המלצה להכשר',
  'מורחב עד תום בדיקה': 'מורחב',
  'אישור ראשוני': 'אישור ראשוני',
  'הכשר סופי': 'הכשר סופי',
  'הסרת מועמדות': 'הסרת מועמדות',
  'פתיחה שגויה': 'פתיחה שגויה',
};

const URGENCY_CLASS: Record<Urgency, string> = {
  מינוי: 'req-badge req-badge--appointment',
  'כניסה לקורס': 'req-badge req-badge--course',
  הרשאות: 'req-badge req-badge--permissions',
};

// ─── Animated check icon (draws on hover) ─────────────────────────────────────

const AnimatedCheckIcon: React.FC = () => (
  <svg
    className="anim-check"
    viewBox="0 0 24 24"
    fill="none"
    width="1em"
    height="1em"
    aria-hidden="true"
  >
    <circle
      className="anim-check__ring"
      cx="12"
      cy="12"
      r="9.5"
      stroke="currentColor"
      strokeWidth="1.5"
    />
    <path
      className="anim-check__mark"
      d="M7.5 12l3 3 6-6"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// ─── KPI card ─────────────────────────────────────────────────────────────────

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent: string;
  onClick?: () => void;
}

const KpiCard: React.FC<KpiCardProps> = ({
  icon,
  label,
  value,
  accent,
  onClick,
}) => (
  <div
    className={`kpi-card${onClick ? ' kpi-card--clickable' : ''}`}
    style={{ '--kpi-accent': accent } as React.CSSProperties}
    onClick={onClick}
    role={onClick ? 'button' : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
  >
    <div className="kpi-card__icon">{icon}</div>
    <div className="kpi-card__body">
      <span className="kpi-card__value">{value}</span>
      <span className="kpi-card__label">{label}</span>
    </div>
  </div>
);

// ─── Component ────────────────────────────────────────────────────────────────

const RequestsPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isManager, user, availableOrgGroups } = useAuth();
  const { data: allRequests = [], isLoading, isError } = useRequests();

  const locationState = location.state as { statusFilter?: CheckStatus; search?: string } | null;
  const [search, setSearch] = useState(locationState?.search ?? '');
  const [statusFilter, setStatusFilter] = useState<CheckStatus | null>(
    locationState?.statusFilter ?? null,
  );
  const [orgFilter, setOrgFilter] = useState<OrgGroup | null>(null);
  const [urgencyFilter, setUrgencyFilter] = useState<Urgency | null>(null);

  // Clients see only requests from their unit (orgGroup)
  const visibleRequests = useMemo(
    () =>
      isManager
        ? allRequests
        : allRequests.filter(
            (r) =>
              user?.orgGroups.length && user.orgGroups.includes(r.orgGroup),
          ),
    [allRequests, isManager, user],
  );

  // Apply filters
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleRequests.filter((r) => {
      if (q && !r.soldierNationalId.includes(q))
        return false;
      if (statusFilter && r.checkStatus !== statusFilter) return false;
      if (orgFilter && r.orgGroup !== orgFilter) return false;
      if (urgencyFilter && r.urgency !== urgencyFilter) return false;
      return true;
    });
  }, [visibleRequests, search, statusFilter, orgFilter, urgencyFilter]);

  // KPI counts (from visible, not filtered)
  const kpi = useMemo(
    () => ({
      total: visibleRequests.length,
      inProgress: visibleRequests.filter((r) => r.checkStatus === 'טרם תוחקר' || r.checkStatus === 'תוחקר')
        .length,
      cleared: visibleRequests.filter((r) => r.checkStatus === 'הכשר סופי').length,
      extended: visibleRequests.filter(
        (r) =>
          r.checkStatus === 'מורחב עד תום בדיקה' ||
          r.checkStatus === 'המלצה להכשר' ||
          r.checkStatus === 'אישור ראשוני',
      ).length,
    }),
    [visibleRequests],
  );

  const hasActiveFilters = !!(
    search ||
    statusFilter ||
    orgFilter ||
    urgencyFilter
  );

  const clearFilters = () => {
    setSearch('');
    setStatusFilter(null);
    setOrgFilter(null);
    setUrgencyFilter(null);
  };

  const handleExport = () => {
    const filename = statusFilter
      ? `בקשות-${statusFilter}-${dayjs().format('DD-MM-YYYY')}`
      : `כל-הבקשות-${dayjs().format('DD-MM-YYYY')}`;

    exportToCsv(filename, [
      { key: 'requestNumber',          label: 'מספר בקשה' },
      { key: 'openedAt',               label: 'תאריך פתיחה' },
      { key: 'soldierFullName',        label: 'שם החייל' },
      { key: 'soldierNationalId',      label: 'תעודת זהות' },
      { key: 'soldierPersonalNumber',  label: 'מספר אישי' },
      { key: 'soldierRank',            label: 'דרגה' },
      { key: 'orgGroup',               label: 'גיס / יחידה' },
      { key: 'requiredClearanceLevel', label: 'רמת סיווג' },
      { key: 'requestedCheckType',     label: 'סוג בדיקה' },
      { key: 'urgency',                label: 'דחיפות' },
      { key: 'checkStatus',            label: 'סטטוס' },
      { key: 'handlerOrg',             label: 'גורם מטפל' },
      { key: 'nextSteps',              label: 'צעדים הבאים' },
      { key: 'nextStepsDate',          label: 'תאריך צעד הבא' },
      { key: 'handlingEndDate',        label: 'תאריך סיום טיפול' },
      ...(isManager ? [{ key: 'requesterName', label: 'מגיש הבקשה' }] : []),
    ], filtered.map((r) => ({
      ...r,
      openedAt: dayjs(r.openedAt).format('DD/MM/YYYY'),
      requiredClearanceLevel: `רמה ${r.requiredClearanceLevel}`,
      nextStepsDate:   r.nextStepsDate   ? dayjs(r.nextStepsDate).format('DD/MM/YYYY')   : '',
      handlingEndDate: r.handlingEndDate ? dayjs(r.handlingEndDate).format('DD/MM/YYYY') : '',
    })));
  };

  // ── Table columns ──────────────────────────────────────────────────────────

  const columns: ColumnsType<NoSecretsRequest> = [
    {
      title: 'מספר בקשה',
      dataIndex: 'requestNumber',
      key: 'requestNumber',
      width: 130,
      render: (v: string) => (
        <span className="req-table__request-num">{v}</span>
      ),
    },
    {
      title: 'תאריך פתיחה',
      dataIndex: 'openedAt',
      key: 'openedAt',
      width: 110,
      render: (v: Date) => (
        <span className="req-table__date">{dayjs(v).format('DD/MM/YY')}</span>
      ),
      sorter: (a, b) => a.openedAt.getTime() - b.openedAt.getTime(),
      defaultSortOrder: 'descend',
    },
    {
      title: 'שם החייל',
      dataIndex: 'soldierFullName',
      key: 'soldierFullName',
      render: (v: string) => <span className="req-table__soldier">{v}</span>,
    },
    ...(isManager
      ? [
          {
            title: 'מגיש הבקשה',
            dataIndex: 'requesterName' as keyof NoSecretsRequest,
            key: 'requesterName',
            width: 140,
            render: (v: unknown) => (
              <span className="req-table__requester">{String(v)}</span>
            ),
          },
        ]
      : []),
    {
      title: 'יחידה / גיס',
      dataIndex: 'orgGroup',
      key: 'orgGroup',
      width: 140,
      render: (v: string) => <span className="req-table__org">{v}</span>,
    },
    {
      title: 'רמת סיווג',
      dataIndex: 'requiredClearanceLevel',
      key: 'requiredClearanceLevel',
      width: 90,
      align: 'center' as const,
      render: (v: number) => <span className="req-table__level">רמה {v}</span>,
      sorter: (a, b) => a.requiredClearanceLevel - b.requiredClearanceLevel,
    },
    {
      title: 'סוג בדיקה',
      dataIndex: 'requestedCheckType',
      key: 'requestedCheckType',
      width: 120,
      render: (v: string) => <span className="req-table__check-type">{v}</span>,
    },
    {
      title: 'דחיפות',
      dataIndex: 'urgency',
      key: 'urgency',
      width: 120,
      render: (v: Urgency) => <span className={URGENCY_CLASS[v]}>{v}</span>,
    },
    {
      title: 'סטטוס',
      dataIndex: 'checkStatus',
      key: 'checkStatus',
      width: 150,
      render: (v: CheckStatus) => (
        <span className={STATUS_CLASS[v]}>{STATUS_SHORT[v]}</span>
      ),
      filters: CHECK_STATUSES.map((s) => ({ text: s, value: s })),
      onFilter: (value, record) => record.checkStatus === value,
    },
    {
      title: 'פעילות',
      key: 'active',
      width: 90,
      align: 'center' as const,
      render: (_: unknown, record: NoSecretsRequest) => {
        const active = !TERMINAL_STATUSES.includes(record.checkStatus);
        return (
          <span className={active ? 'req-badge req-badge--active' : 'req-badge req-badge--inactive'}>
            {active ? 'פעיל' : 'לא פעיל'}
          </span>
        );
      },
      filters: [
        { text: 'פעיל', value: 'active' },
        { text: 'לא פעיל', value: 'inactive' },
      ],
      onFilter: (value, record) => {
        const active = !TERMINAL_STATUSES.includes(record.checkStatus);
        return value === 'active' ? active : !active;
      },
    },
    {
      title: '',
      key: 'actions',
      width: 60,
      align: 'center' as const,
      render: (_: unknown, record: NoSecretsRequest) => (
        <Tooltip title="פרטי בקשה">
          <Button
            type="text"
            size="small"
            icon={<EyeOutlined />}
            className="req-table__action-btn"
            onClick={() => navigate(`/requests/${record.id}`)}
            aria-label={`פתח בקשה ${record.requestNumber}`}
          />
        </Tooltip>
      ),
    },
  ];

  // ── Render ─────────────────────────────────────────────────────────────────

  if (isError) {
    return (
      <div className="requests-page__error" role="alert">
        <Result status="error" title="שגיאה בטעינת הבקשות" subTitle="אנא רענן את הדף ונסה שוב." />
      </div>
    );
  }

  return (
    <div className="requests-page">
      {/* Page header */}
      <div className="requests-page__header">
        <div className="requests-page__header-left">
          <FileTextOutlined
            className="requests-page__header-icon"
            aria-hidden="true"
          />
          <div>
            <h2 className="requests-page__title">בקשות סיווג ביטחוני</h2>
            <p className="requests-page__subtitle">
              {isManager ? 'כל הבקשות במערכת' : 'הבקשות שהגשת'}
            </p>
          </div>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => navigate('/requests/new')}
          className="requests-page__new-btn"
        >
          בקשה חדשה
        </Button>
      </div>

      {/* KPI row */}
      <div className="requests-page__kpi-row">
        <KpiCard
          icon={<FileTextOutlined />}
          label="סה״כ בקשות"
          value={kpi.total}
          accent="var(--ns-accent-blue)"
          onClick={() => setStatusFilter(null)}
        />
        <KpiCard
          icon={<SyncOutlined />}
          label="בתהליך"
          value={kpi.inProgress}
          accent="#a78bfa"
          onClick={() => setStatusFilter('טרם תוחקר')}
        />
        <KpiCard
          icon={<AnimatedCheckIcon />}
          label="הכשר"
          value={kpi.cleared}
          accent="#34d399"
          onClick={() => setStatusFilter('הכשר סופי')}
        />
        <KpiCard
          icon={<ClockCircleOutlined />}
          label="ממתין / מורחב"
          value={kpi.extended}
          accent="#fbbf24"
          onClick={() => setStatusFilter('מורחב עד תום בדיקה')}
        />
      </div>

      {/* Filters */}
      <div className="requests-page__filters">
        <Input
          prefix={<SearchOutlined />}
          placeholder="חיפוש לפי מספר תעודת זהות"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          allowClear
          className="requests-page__search"
        />
        <Select
          placeholder="כל הסטטוסים"
          allowClear
          value={statusFilter ?? undefined}
          onChange={(v) => setStatusFilter((v as CheckStatus) ?? null)}
          options={CHECK_STATUSES.map((s) => ({ value: s, label: s }))}
          className="requests-page__filter-select"
        />
        <Select
          placeholder="כל הגייסות"
          allowClear
          value={orgFilter ?? undefined}
          onChange={(v) => setOrgFilter((v as OrgGroup) ?? null)}
          options={availableOrgGroups.map((o) => ({ value: o, label: o }))}
          className="requests-page__filter-select"
        />
        <Select
          placeholder="כל הדחיפויות"
          allowClear
          value={urgencyFilter ?? undefined}
          onChange={(v) => setUrgencyFilter((v as Urgency) ?? null)}
          options={URGENCIES.map((u) => ({ value: u, label: u }))}
          className="requests-page__filter-select"
        />
        {hasActiveFilters && (
          <Button
            size="small"
            onClick={clearFilters}
            className="requests-page__clear-btn"
          >
            נקה סינון
          </Button>
        )}
        <Button
          icon={<DownloadOutlined />}
          onClick={handleExport}
          disabled={filtered.length === 0}
        >
          ייצוא לאקסל ({filtered.length})
        </Button>
      </div>

      {/* Results count */}
      {hasActiveFilters && (
        <p className="requests-page__results-count">
          מוצגות {filtered.length} מתוך {visibleRequests.length} בקשות
        </p>
      )}

      {/* Table */}
      <div className="requests-page__table-wrap">
        {isLoading ? (
          <div className="requests-page__loading">
            <Spin size="large" />
            <span>טוען בקשות…</span>
          </div>
        ) : (
          <Table<NoSecretsRequest>
            dataSource={filtered}
            columns={columns}
            rowKey="id"
            size="middle"
            className="requests-page__table"
            pagination={{
              pageSize: 10,
              showSizeChanger: false,
              showTotal: (total) => `סה״כ ${total} בקשות`,
            }}
            locale={{ emptyText: 'לא נמצאו בקשות' }}
            onRow={(record) => ({
              onClick: () => navigate(`/requests/${record.id}`),
              style: { cursor: 'pointer' },
              className: TERMINAL_STATUSES.includes(record.checkStatus) ? 'req-row--inactive' : undefined,
            })}
          />
        )}
      </div>
    </div>
  );
};

export default RequestsPage;
