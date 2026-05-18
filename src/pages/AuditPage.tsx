import React, { useEffect, useMemo, useState } from 'react';
import { Button, Table, Tabs, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  AuditOutlined,
  DownloadOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import cn from 'classnames';
import { useRequests } from '../hooks/useRequests';
import { getAccessLog, type AccessLogEntry } from '../utils/accessLog';
import { exportToCsv } from '../utils/exportCsv';
import type { CheckStatus } from '../types/noSecrets';

// ─── Status badge reuse ───────────────────────────────────────────────────────

const STATUS_CLASS: Record<CheckStatus, string> = {
  'טרם תוחקר':          'req-badge req-badge--inprogress',
  'תוחקר':              'req-badge req-badge--inprogress',
  'המלצה להכשר':        'req-badge req-badge--recommended',
  'מורחב עד תום בדיקה': 'req-badge req-badge--extended',
  'אישור ראשוני':       'req-badge req-badge--recommended',
  'הכשר סופי':          'req-badge req-badge--cleared',
  'הסרת מועמדות':       'req-badge req-badge--removed',
  'פתיחה שגויה':        'req-badge req-badge--invalid',
};

// ─── Toolbar row (count + export button) ─────────────────────────────────────

const TabToolbar: React.FC<{
  count: number;
  label: string;
  onExport: () => void;
}> = ({ count, label, onExport }) => (
  <div className="audit-tab__toolbar">
    <span className="audit-tab__count">
      <span className="audit-tab__count-num">{count}</span>
      {label}
    </span>
    <Button size="small" icon={<DownloadOutlined />} onClick={onExport}>
      ייצוא CSV
    </Button>
  </div>
);

// ─── Status changes data shape ────────────────────────────────────────────────

interface StatusRow {
  key: string;
  requestNumber: string;
  soldierName: string;
  orgGroup: string;
  status: CheckStatus;
  changedAt: Date;
  changedBy: string;
  note: string;
}

const STATUS_COLUMNS: ColumnsType<StatusRow> = [
  {
    title: 'מספר בקשה',
    dataIndex: 'requestNumber',
    key: 'requestNumber',
    width: 130,
    render: (v: string) => <span className="audit-mono">{v}</span>,
  },
  {
    title: 'שם חייל',
    dataIndex: 'soldierName',
    key: 'soldierName',
    width: 150,
  },
  {
    title: 'יחידה / גיס',
    dataIndex: 'orgGroup',
    key: 'orgGroup',
    width: 130,
  },
  {
    title: 'סטטוס',
    dataIndex: 'status',
    key: 'status',
    width: 160,
    render: (s: CheckStatus) => <span className={cn(STATUS_CLASS[s])}>{s}</span>,
  },
  {
    title: 'תאריך שינוי',
    dataIndex: 'changedAt',
    key: 'changedAt',
    width: 140,
    render: (d: Date) => dayjs(d).format('DD/MM/YYYY HH:mm'),
    sorter: (a: StatusRow, b: StatusRow) => dayjs(a.changedAt).valueOf() - dayjs(b.changedAt).valueOf(),
    defaultSortOrder: 'descend',
  },
  {
    title: 'שונה על ידי',
    dataIndex: 'changedBy',
    key: 'changedBy',
    width: 130,
  },
  {
    title: 'הערה',
    dataIndex: 'note',
    key: 'note',
    render: (v: string) => v || '—',
  },
];

// ─── Access log columns ───────────────────────────────────────────────────────

const ACCESS_COLUMNS: ColumnsType<AccessLogEntry> = [
  {
    title: 'משתמש',
    dataIndex: 'userName',
    key: 'userName',
    width: 140,
  },
  {
    title: 'תפקיד',
    dataIndex: 'userRole',
    key: 'userRole',
    width: 100,
  },
  {
    title: 'פעולה',
    dataIndex: 'action',
    key: 'action',
    width: 140,
    render: (a: AccessLogEntry['action']) => {
      const color =
        a === 'יצירת בקשה' ? 'blue' : a === 'עדכון בקשה' ? 'green' : 'default';
      return <Tag color={color}>{a}</Tag>;
    },
  },
  {
    title: 'מספר בקשה',
    dataIndex: 'requestNumber',
    key: 'requestNumber',
    width: 130,
    render: (v: string) => <span className="audit-mono">{v}</span>,
  },
  {
    title: 'תאריך ושעה',
    dataIndex: 'timestamp',
    key: 'timestamp',
    width: 140,
    render: (d: Date) => dayjs(d).format('DD/MM/YYYY HH:mm'),
    sorter: (a: AccessLogEntry, b: AccessLogEntry) =>
      dayjs(a.timestamp).valueOf() - dayjs(b.timestamp).valueOf(),
    defaultSortOrder: 'descend',
  },
];

// ─── Page ─────────────────────────────────────────────────────────────────────

const AuditPage: React.FC = () => {
  const { data: requests = [] } = useRequests();

  const [accessEntries, setAccessEntries] = useState<AccessLogEntry[]>([]);

  useEffect(() => {
    setAccessEntries(getAccessLog());
  }, []);

  // Flatten all statusHistory entries from all requests
  const statusRows = useMemo<StatusRow[]>(() => {
    return requests
      .flatMap((req) =>
        req.statusHistory.map((entry, i) => ({
          key: `${req.id}-${i}`,
          requestNumber: req.requestNumber,
          soldierName: req.soldierFullName,
          orgGroup: req.orgGroup,
          status: entry.status,
          changedAt: new Date(entry.changedAt),
          changedBy: entry.changedBy,
          note: entry.note ?? '',
        })),
      )
      .sort((a, b) => b.changedAt.getTime() - a.changedAt.getTime());
  }, [requests]);

  // ── CSV exports ──────────────────────────────────────────────────────────────

  const exportStatusCsv = () => {
    exportToCsv(
      `יומן-סטטוסים-${dayjs().format('YYYY-MM-DD')}`,
      [
        { key: 'requestNumber', label: 'מספר בקשה' },
        { key: 'soldierName', label: 'שם חייל' },
        { key: 'orgGroup', label: 'יחידה / גיס' },
        { key: 'status', label: 'סטטוס' },
        { key: 'changedAt', label: 'תאריך שינוי' },
        { key: 'changedBy', label: 'שונה על ידי' },
        { key: 'note', label: 'הערה' },
      ],
      statusRows.map((r) => ({
        ...r,
        changedAt: dayjs(r.changedAt).format('DD/MM/YYYY HH:mm'),
      })),
    );
  };

  const exportAccessCsv = () => {
    exportToCsv(
      `יומן-גישה-${dayjs().format('YYYY-MM-DD')}`,
      [
        { key: 'userName', label: 'משתמש' },
        { key: 'userRole', label: 'תפקיד' },
        { key: 'action', label: 'פעולה' },
        { key: 'requestNumber', label: 'מספר בקשה' },
        { key: 'timestamp', label: 'תאריך ושעה' },
      ],
      accessEntries.map((e) => ({
        ...e,
        timestamp: dayjs(e.timestamp).format('DD/MM/YYYY HH:mm'),
      })),
    );
  };

  // ── Tab items ─────────────────────────────────────────────────────────────────

  const tabItems = [
    {
      key: 'status',
      label: (
        <span className="audit-tab__label">
          <SafetyOutlined aria-hidden="true" />
          שינויי סטטוס
          <span className="audit-tab__badge">{statusRows.length}</span>
        </span>
      ),
      children: (
        <div>
          <TabToolbar count={statusRows.length} label=" רשומות" onExport={exportStatusCsv} />
          <Table<StatusRow>
            dataSource={statusRows}
            columns={STATUS_COLUMNS}
            rowKey="key"
            size="small"
            pagination={{ pageSize: 15, showSizeChanger: false }}
            className="audit-table"
            scroll={{ x: 800 }}
          />
        </div>
      ),
    },
    {
      key: 'access',
      label: (
        <span className="audit-tab__label">
          <AuditOutlined aria-hidden="true" />
          יומן גישה
          <span className="audit-tab__badge">{accessEntries.length}</span>
        </span>
      ),
      children: (
        <div>
          <TabToolbar count={accessEntries.length} label=" פעולות" onExport={exportAccessCsv} />
          <Table<AccessLogEntry>
            dataSource={accessEntries}
            columns={ACCESS_COLUMNS}
            rowKey="id"
            size="small"
            pagination={{ pageSize: 15, showSizeChanger: false }}
            className="audit-table"
            scroll={{ x: 650 }}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="audit-page">
      <div className="audit-page__header">
        <div>
          <h2 className="audit-page__title">יומן ביקורת</h2>
          <p className="audit-page__subtitle">
            תיעוד מלא של פעולות המערכת — שינויי סטטוס ויומן גישה
          </p>
        </div>
      </div>

      <Tabs
        defaultActiveKey="status"
        items={tabItems}
        className="audit-page__tabs"
      />
    </div>
  );
};

export default AuditPage;
