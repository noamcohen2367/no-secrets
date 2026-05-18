import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Drawer, Select, Spin } from 'antd';
import {
  ArrowLeftOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import cn from 'classnames';
import { useAuth } from '../contexts/AuthContext';
import { useRequests } from '../hooks/useRequests';
import {
  CLEARANCE_LEVELS,
  CHECK_STATUSES,
  HANDLER_ORGS,
  URGENCIES,
  type CheckStatus,
  type NoSecretsRequest,
  type Urgency,
} from '../types/noSecrets';

// ─── Animated check icon (draws circle + checkmark on hover) ─────────────────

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

// ─── Color maps ───────────────────────────────────────────────────────────────

const STATUS_BAR_COLOR: Record<CheckStatus, string> = {
  'טרם תוחקר': '#a78bfa',
  תוחקר: '#3b82f6',
  'המלצה להכשר': '#2dd4bf',
  'מורחב עד תום בדיקה': '#fbbf24',
  'אישור ראשוני': '#f59e0b',
  'הכשר סופי': '#34d399',
  'הסרת מועמדות': '#ef4444',
  'פתיחה שגויה': '#94a3b8',
};

const STATUS_BADGE_CLASS: Record<CheckStatus, string> = {
  'טרם תוחקר': 'req-badge req-badge--inprogress',
  תוחקר: 'req-badge req-badge--inprogress',
  'המלצה להכשר': 'req-badge req-badge--recommended',
  'מורחב עד תום בדיקה': 'req-badge req-badge--extended',
  'אישור ראשוני': 'req-badge req-badge--recommended',
  'הכשר סופי': 'req-badge req-badge--cleared',
  'הסרת מועמדות': 'req-badge req-badge--removed',
  'פתיחה שגויה': 'req-badge req-badge--invalid',
};

const URGENCY_BAR_COLOR: Record<Urgency, string> = {
  מינוי: '#8b5cf6',
  'כניסה לקורס': '#3b82f6',
  הרשאות: '#f59e0b',
};

const LEVEL_BAR_COLOR: Record<number, string> = {
  1: '#22d3ee',
  2: '#3b82f6',
  3: '#8b5cf6',
  4: '#f59e0b',
  5: '#ef4444',
};

const ORG_PIE_COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444'];

const HANDLER_ORG_COLORS = [
  '#3b82f6',
  '#8b5cf6',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#ec4899',
  '#94a3b8',
];

// ─── PieChart (pure SVG) ──────────────────────────────────────────────────

interface PieSlice {
  label: string;
  count: number;
  color: string;
}

const PieChart: React.FC<{
  slices: PieSlice[];
  size?: number;
  onSliceClick?: (label: string) => void;
}> = ({ slices, size = 180, onSliceClick }) => {
  const total = slices.reduce((s, d) => s + d.count, 0);
  if (!total) return null;

  const r = size / 2;
  const cx = r;
  const cy = r;
  const ir = r * 0.55; // donut inner radius

  let cumAngle = -Math.PI / 2;

  const paths = slices
    .filter((s) => s.count > 0)
    .map((s) => {
      const angle = (s.count / total) * 2 * Math.PI;
      const startOuter = {
        x: cx + r * Math.cos(cumAngle),
        y: cy + r * Math.sin(cumAngle),
      };
      const startInner = {
        x: cx + ir * Math.cos(cumAngle),
        y: cy + ir * Math.sin(cumAngle),
      };
      cumAngle += angle;
      const endOuter = {
        x: cx + r * Math.cos(cumAngle),
        y: cy + r * Math.sin(cumAngle),
      };
      const endInner = {
        x: cx + ir * Math.cos(cumAngle),
        y: cy + ir * Math.sin(cumAngle),
      };
      const large = angle > Math.PI ? 1 : 0;

      const d = [
        `M ${startOuter.x} ${startOuter.y}`,
        `A ${r} ${r} 0 ${large} 1 ${endOuter.x} ${endOuter.y}`,
        `L ${endInner.x} ${endInner.y}`,
        `A ${ir} ${ir} 0 ${large} 0 ${startInner.x} ${startInner.y}`,
        'Z',
      ].join(' ');

      return (
        <path
          key={s.label}
          d={d}
          fill={s.color}
          style={{
            cursor: onSliceClick ? 'pointer' : 'default',
            opacity: 1,
            transition: 'opacity 0.15s',
          }}
          onClick={() => onSliceClick?.(s.label)}
          onMouseEnter={(e) => {
            if (onSliceClick)
              (e.currentTarget as SVGPathElement).style.opacity = '0.75';
          }}
          onMouseLeave={(e) => {
            if (onSliceClick)
              (e.currentTarget as SVGPathElement).style.opacity = '1';
          }}
        />
      );
    });

  return (
    <div className="pie-chart">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {paths}
      </svg>
      <ul className="pie-chart__legend">
        {slices
          .filter((s) => s.count > 0)
          .map((s) => (
            <li
              key={s.label}
              className="pie-chart__legend-item"
              style={{ cursor: onSliceClick ? 'pointer' : 'default' }}
              onClick={() => onSliceClick?.(s.label)}
            >
              <span
                className="pie-chart__legend-dot"
                style={{ background: s.color }}
              />
              <span className="pie-chart__legend-label">{s.label}</span>
              <span className="pie-chart__legend-count">{s.count}</span>
            </li>
          ))}
      </ul>
    </div>
  );
};

// ─── StatBar ──────────────────────────────────────────────────────────────────

interface StatBarProps {
  label: string;
  count: number;
  pct: number;
  color: string;
  index?: number;
}

const StatBar: React.FC<StatBarProps> = ({
  label,
  count,
  pct,
  color,
  index = 0,
}) => (
  <div className="stat-bar">
    <div className="stat-bar__header">
      <span className="stat-bar__label">{label}</span>
      <span className="stat-bar__value">
        {count}
        <span className="stat-bar__pct"> ({pct}%)</span>
      </span>
    </div>
    <div className="stat-bar__track">
      <div
        className="stat-bar__fill"
        style={
          {
            '--bar-pct': `${Math.max(pct, pct > 0 ? 2 : 0)}%`,
            background: color,
            animationDelay: `${300 + index * 80}ms`,
          } as React.CSSProperties
        }
      />
    </div>
  </div>
);

// ─── DashCard ─────────────────────────────────────────────────────────────────

interface DashCardProps {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}

const DashCard: React.FC<DashCardProps> = ({ title, children, action }) => (
  <div className="dash-card">
    <div className="dash-card__header">
      <h3 className="dash-card__title">{title}</h3>
      {action}
    </div>
    {children}
  </div>
);

// ─── Page ─────────────────────────────────────────────────────────────────────

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isManager } = useAuth();
  const { data: allRequests = [], isLoading } = useRequests();

  // קב"מ רואה רק בקשות של היחידה שלו, רמ"ד רואה הכל
  const requests = useMemo(
    () =>
      isManager
        ? allRequests
        : allRequests.filter(
            (r) =>
              user?.orgGroups.length && user.orgGroups.includes(r.orgGroup),
          ),
    [allRequests, isManager, user],
  );

  const total = requests.length;

  const statusStats = useMemo(
    () =>
      CHECK_STATUSES.map((s) => {
        const count = requests.filter((r) => r.checkStatus === s).length;
        return {
          status: s,
          count,
          pct: total ? Math.round((count / total) * 100) : 0,
        };
      }),
    [requests, total],
  );

  const urgencyStats = useMemo(
    () =>
      URGENCIES.map((u) => {
        const count = requests.filter((r) => r.urgency === u).length;
        return {
          urgency: u,
          count,
          pct: total ? Math.round((count / total) * 100) : 0,
        };
      }),
    [requests, total],
  );

  const levelStats = useMemo(
    () =>
      CLEARANCE_LEVELS.map((level) => {
        const count = requests.filter(
          (r) => r.requiredClearanceLevel === level,
        ).length;
        return {
          level,
          count,
          pct: total ? Math.round((count / total) * 100) : 0,
        };
      }),
    [requests, total],
  );

  const recent = useMemo(
    () =>
      [...requests]
        .sort(
          (a, b) =>
            new Date(b.openedAt).getTime() - new Date(a.openedAt).getTime(),
        )
        .slice(0, 6),
    [requests],
  );

  const [handlerOrgStatusFilter, setHandlerOrgStatusFilter] =
    useState<CheckStatus | null>(null);
  const [orgStatusFilter, setOrgStatusFilter] = useState<CheckStatus | null>(
    null,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTitle, setDrawerTitle] = useState('');
  const [drawerItems, setDrawerItems] = useState<NoSecretsRequest[]>([]);

  const onHandlerOrgSliceClick = (label: string) => {
    const base = handlerOrgStatusFilter
      ? requests.filter((r) => r.checkStatus === handlerOrgStatusFilter)
      : requests;
    setDrawerTitle(label);
    setDrawerItems(
      label === 'ללא גורם מטפל'
        ? base.filter((r) => !r.handlerOrg)
        : base.filter((r) => r.handlerOrg === label),
    );
    setDrawerOpen(true);
  };

  const onOrgGroupSliceClick = (label: string) => {
    const base = orgStatusFilter
      ? requests.filter((r) => r.checkStatus === orgStatusFilter)
      : requests;
    setDrawerTitle(label);
    setDrawerItems(base.filter((r) => r.orgGroup === label));
    setDrawerOpen(true);
  };

  const handlerOrgSlices = useMemo(() => {
    const base = handlerOrgStatusFilter
      ? requests.filter((r) => r.checkStatus === handlerOrgStatusFilter)
      : requests;
    const withoutHandler = base.filter((r) => !r.handlerOrg).length;
    const slices: PieSlice[] = HANDLER_ORGS.map((org, idx) => ({
      label: org,
      count: base.filter((r) => r.handlerOrg === org).length,
      color: HANDLER_ORG_COLORS[idx],
    }));
    if (withoutHandler > 0) {
      slices.push({
        label: 'ללא גורם מטפל',
        count: withoutHandler,
        color: '#94a3b8',
      });
    }
    return slices;
  }, [requests, handlerOrgStatusFilter]);

  const orgGroupSlices = useMemo(() => {
    const base = orgStatusFilter
      ? requests.filter((r) => r.checkStatus === orgStatusFilter)
      : requests;
    const uniqueOrgs = [...new Set(base.map((r) => r.orgGroup))].sort();
    return uniqueOrgs.map((org, idx) => ({
      label: org,
      count: base.filter((r) => r.orgGroup === org).length,
      color: ORG_PIE_COLORS[idx % ORG_PIE_COLORS.length],
    }));
  }, [requests, orgStatusFilter]);

  // KPI derived values
  const notInvestigated = requests.filter(
    (r) => r.checkStatus === 'טרם תוחקר',
  ).length;
  const investigated = requests.filter((r) => r.checkStatus === 'תוחקר').length;
  const cleared = requests.filter((r) => r.checkStatus === 'הכשר סופי').length;
  const pending = requests.filter(
    (r) =>
      r.checkStatus === 'המלצה להכשר' ||
      r.checkStatus === 'מורחב עד תום בדיקה' ||
      r.checkStatus === 'אישור ראשוני',
  ).length;

  if (isLoading) {
    return (
      <div className="dashboard-page dashboard-page--loading">
        <Spin size="large" />
        <span>טוען נתונים…</span>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      {/* ── Header ───────────────────────────────────────────────────────────── */}
      <div className="dashboard-page__header">
        <div>
          <h2 className="dashboard-page__title">לוח מחוונים</h2>
          <p className="dashboard-page__subtitle">
            סיכום מצב בזמן אמת — {total} בקשות במערכת
          </p>
        </div>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/requests')}
        >
          לרשימת הבקשות
        </Button>
      </div>

      {/* ── KPI row ───────────────────────────────────────────────────────────── */}
      <div className="dashboard-page__kpi-row">
        <div
          className="kpi-card kpi-card--clickable"
          style={{ '--kpi-accent': '#3b82f6' } as React.CSSProperties}
          onClick={() => navigate('/requests')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === 'Enter' && navigate('/requests')}
        >
          <div className="kpi-card__icon">
            <FileTextOutlined />
          </div>
          <div className="kpi-card__body">
            <span className="kpi-card__value">{total}</span>
            <span className="kpi-card__label">סה״כ בקשות במערכת</span>
          </div>
        </div>

        <div
          className="kpi-card kpi-card--clickable"
          style={{ '--kpi-accent': '#a78bfa' } as React.CSSProperties}
          onClick={() =>
            navigate('/requests', { state: { statusFilter: 'טרם תוחקר' } })
          }
          role="button"
          tabIndex={0}
          onKeyDown={(e) =>
            e.key === 'Enter' &&
            navigate('/requests', { state: { statusFilter: 'טרם תוחקר' } })
          }
        >
          <div className="kpi-card__icon">
            <SyncOutlined />
          </div>
          <div className="kpi-card__body">
            <span className="kpi-card__value">{notInvestigated}</span>
            <span className="kpi-card__label">ממתינות לטיפול</span>
          </div>
        </div>

        <div
          className="kpi-card kpi-card--clickable"
          style={{ '--kpi-accent': '#3b82f6' } as React.CSSProperties}
          onClick={() =>
            navigate('/requests', { state: { statusFilter: 'תוחקר' } })
          }
          role="button"
          tabIndex={0}
          onKeyDown={(e) =>
            e.key === 'Enter' &&
            navigate('/requests', { state: { statusFilter: 'תוחקר' } })
          }
        >
          <div className="kpi-card__icon">
            <SyncOutlined />
          </div>
          <div className="kpi-card__body">
            <span className="kpi-card__value">{investigated}</span>
            <span className="kpi-card__label">בתהליך בדיקה</span>
          </div>
        </div>

        <div
          className="kpi-card kpi-card--clickable"
          style={{ '--kpi-accent': '#34d399' } as React.CSSProperties}
          onClick={() =>
            navigate('/requests', { state: { statusFilter: 'הכשר סופי' } })
          }
          role="button"
          tabIndex={0}
          onKeyDown={(e) =>
            e.key === 'Enter' &&
            navigate('/requests', { state: { statusFilter: 'הכשר סופי' } })
          }
        >
          <div className="kpi-card__icon">
            <AnimatedCheckIcon />
          </div>
          <div className="kpi-card__body">
            <span className="kpi-card__value">{cleared}</span>
            <span className="kpi-card__label">הוכשרו סופית</span>
          </div>
        </div>

        <div
          className="kpi-card kpi-card--clickable"
          style={{ '--kpi-accent': '#fbbf24' } as React.CSSProperties}
          onClick={() =>
            navigate('/requests', {
              state: { statusFilter: 'מורחב עד תום בדיקה' },
            })
          }
          role="button"
          tabIndex={0}
          onKeyDown={(e) =>
            e.key === 'Enter' &&
            navigate('/requests', {
              state: { statusFilter: 'מורחב עד תום בדיקה' },
            })
          }
        >
          <div className="kpi-card__icon">
            <ClockCircleOutlined />
          </div>
          <div className="kpi-card__body">
            <span className="kpi-card__value">{pending}</span>
            <span className="kpi-card__label">ממתינות לאישור</span>
          </div>
        </div>
      </div>

      {/* ── Manager-only pie charts ───────────────────────────────────────────── */}
      {isManager && (
        <div className="dashboard-page__row">
          <DashCard
            title="התפלגות לפי גורם מטפל"
            action={
              <Select
                size="small"
                allowClear
                placeholder="כל הסטטוסים"
                value={handlerOrgStatusFilter ?? undefined}
                onChange={(v) =>
                  setHandlerOrgStatusFilter((v as CheckStatus) ?? null)
                }
                options={CHECK_STATUSES.map((s) => ({ value: s, label: s }))}
                style={{ width: 160 }}
                popupMatchSelectWidth={false}
              />
            }
          >
            <PieChart
              slices={handlerOrgSlices}
              onSliceClick={onHandlerOrgSliceClick}
            />
          </DashCard>

          <DashCard
            title="התפלגות לפי גיס / אוגדה"
            action={
              <Select
                size="small"
                allowClear
                placeholder="כל הסטטוסים"
                value={orgStatusFilter ?? undefined}
                onChange={(v) => setOrgStatusFilter((v as CheckStatus) ?? null)}
                options={CHECK_STATUSES.map((s) => ({ value: s, label: s }))}
                style={{ width: 160 }}
                popupMatchSelectWidth={false}
              />
            }
          >
            <PieChart
              slices={orgGroupSlices}
              onSliceClick={onOrgGroupSliceClick}
            />
          </DashCard>
        </div>
      )}

      {/* ── Distribution row ─────────────────────────────────────────────────── */}
      <div className="dashboard-page__row">
        <DashCard title="התפלגות לפי סטטוס">
          <div className="dash-card__bars">
            {statusStats.map(({ status, count, pct }, idx) => (
              <StatBar
                key={status}
                label={status}
                count={count}
                pct={pct}
                color={STATUS_BAR_COLOR[status]}
                index={idx}
              />
            ))}
          </div>
        </DashCard>


      </div>

      {/* ── Bottom row ───────────────────────────────────────────────────────── */}
      <div className="dashboard-page__row">
        {/* Urgency + Clearance level */}
        <DashCard title="דחיפות ורמות סיווג">
          <div className="dash-card__section-label">לפי דחיפות</div>
          <div className="dash-card__bars">
            {urgencyStats.map(({ urgency, count, pct }, idx) => (
              <StatBar
                key={urgency}
                label={urgency}
                count={count}
                pct={pct}
                color={URGENCY_BAR_COLOR[urgency]}
                index={idx}
              />
            ))}
          </div>

          <div className="dash-card__divider" />

          <div className="dash-card__section-label">לפי רמת סיווג</div>
          <div className="dash-card__bars">
            {levelStats.map(({ level, count, pct }, idx) => (
              <StatBar
                key={level}
                label={`רמה ${level}`}
                count={count}
                pct={pct}
                color={LEVEL_BAR_COLOR[level]}
                index={idx + 3}
              />
            ))}
          </div>
        </DashCard>

        {/* Recent requests */}
        <DashCard
          title="בקשות אחרונות"
          action={
            <button
              className="dash-card__see-all"
              onClick={() => navigate('/requests')}
            >
              ראה הכל
            </button>
          }
        >
          <ul className="dash-recent" role="list">
            {recent.map((req) => (
              <li
                key={req.id}
                className="dash-recent__item"
                onClick={() => navigate(`/requests/${req.id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) =>
                  e.key === 'Enter' && navigate(`/requests/${req.id}`)
                }
              >
                <div className="dash-recent__meta">
                  <span className="dash-recent__num">{req.requestNumber}</span>
                  <span className="dash-recent__date">
                    {dayjs(req.openedAt).format('DD/MM/YYYY')}
                  </span>
                </div>
                <span className="dash-recent__name">{req.soldierFullName}</span>
                <span className={cn(STATUS_BADGE_CLASS[req.checkStatus])}>
                  {req.checkStatus}
                </span>
              </li>
            ))}
          </ul>
        </DashCard>
      </div>

      <Drawer
        title={drawerTitle}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={420}
        placement="left"
      >
        {drawerItems.length === 0 ? (
          <p style={{ color: 'var(--ns-text-tertiary)' }}>אין בקשות</p>
        ) : (
          <ul className="dash-recent" role="list">
            {drawerItems.map((req) => (
              <li
                key={req.id}
                className="dash-recent__item"
                onClick={() => {
                  setDrawerOpen(false);
                  navigate(`/requests/${req.id}`);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setDrawerOpen(false);
                    navigate(`/requests/${req.id}`);
                  }
                }}
              >
                <div className="dash-recent__meta">
                  <span className="dash-recent__num">{req.requestNumber}</span>
                  <span className="dash-recent__date">
                    {dayjs(req.openedAt).format('DD/MM/YYYY')}
                  </span>
                </div>
                <span className="dash-recent__name">{req.soldierFullName}</span>
                <span className={cn(STATUS_BADGE_CLASS[req.checkStatus])}>
                  {req.checkStatus}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </div>
  );
};

export default DashboardPage;
