import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  DatePicker,
  Input,
  InputNumber,
  message,
  Modal,
  notification,
  Select,
  Spin,
  Timeline,
  Upload,
} from 'antd';
import type { UploadFile, RcFile } from 'antd/es/upload/interface';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  FileOutlined,
  LeftOutlined,
  SyncOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { Controller, useForm } from 'react-hook-form';
import dayjs from 'dayjs';
import cn from 'classnames';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationsContext';
import { useRequests } from '../hooks/useRequests';
import { useUpdateRequest } from '../hooks/useUpdateRequest';
import { logEmail } from '../utils/emailLog';
import { logAccess } from '../utils/accessLog';
import { buildChangeSummary } from '../utils/buildChangeSummary';
import { backend } from '../api/backend';
import {
  CHECK_STATUSES,
  CLEARANCE_LEVELS,
  HANDLER_ORGS,
  INTERVIEW_LOCATIONS,
  REQUESTED_CHECK_TYPES,
  SOLDIER_RANKS,
  SERVICE_TYPES,
  TERMINAL_STATUSES,
  URGENCIES,
  type CheckStatus,
  type ClearanceLevel,
  type HandlerOrg,
  type InterviewLocation,
  type NoSecretsRequest,
  type RequestedCheckType,
  type RequestFile,
  type ServiceType,
  type SoldierRank,
  type StatusHistoryEntry,
  type Urgency,
} from '../types/noSecrets';

// ─── Status badge config (reuse req-badge classes from RequestsPage.scss) ──────

const STATUS_CLASS: Record<CheckStatus, string> = {
  'טרם תוחקר':           'req-badge req-badge--inprogress',
  'תוחקר':               'req-badge req-badge--inprogress',
  'המלצה להכשר':         'req-badge req-badge--recommended',
  'מורחב עד תום בדיקה':  'req-badge req-badge--extended',
  'אישור ראשוני':        'req-badge req-badge--recommended',
  'הכשר סופי':           'req-badge req-badge--cleared',
  'הסרת מועמדות':        'req-badge req-badge--extended',
  'פתיחה שגויה':         'req-badge req-badge--extended',
};

const STATUS_TIMELINE_COLOR: Record<CheckStatus, string> = {
  'טרם תוחקר':           '#a78bfa',
  'תוחקר':               '#3b82f6',
  'המלצה להכשר':         '#2dd4bf',
  'מורחב עד תום בדיקה':  '#f59e0b',
  'אישור ראשוני':        '#f59e0b',
  'הכשר סופי':           '#10b981',
  'הסרת מועמדות':        '#ef4444',
  'פתיחה שגויה':         '#6b7280',
};

// ─── Read-only field ──────────────────────────────────────────────────────────

const DetailField: React.FC<{ label: string; value?: string | number | null }> = ({
  label,
  value,
}) => (
  <div className="detail-field">
    <span className="detail-field__label">{label}</span>
    <span className="detail-field__value">{value ?? '—'}</span>
  </div>
);

// ─── Part A form values (manager edits) ──────────────────────────────────────

interface PartAFormValues {
  soldierFullName: string;
  soldierNationalId: string;
  soldierPersonalNumber: string;
  soldierRank: SoldierRank | '';
  soldierRole: string;
  soldierAge: number | null;
  serviceType: ServiceType | '';
  postingUnit: string;
  orgGroup: string;
  soldierPhone: string;
  commanderName: string;
  commanderPhone: string;
  requiredClearanceLevel: ClearanceLevel | '';
  urgency: Urgency | '';
  requestedCheckType: RequestedCheckType | '';
  interviewDate: dayjs.Dayjs | null;
  interviewLocation: InterviewLocation | '';
}

const toPartADefaults = (req: NoSecretsRequest): PartAFormValues => ({
  soldierFullName: req.soldierFullName,
  soldierNationalId: req.soldierNationalId,
  soldierPersonalNumber: req.soldierPersonalNumber,
  soldierRank: req.soldierRank,
  soldierRole: req.soldierRole,
  soldierAge: req.soldierAge,
  serviceType: req.serviceType,
  postingUnit: req.postingUnit,
  orgGroup: req.orgGroup,
  soldierPhone: req.soldierPhone ?? '',
  commanderName: req.commanderName,
  commanderPhone: req.commanderPhone ?? '',
  requiredClearanceLevel: req.requiredClearanceLevel,
  urgency: req.urgency,
  requestedCheckType: req.requestedCheckType,
  interviewDate: req.interviewDate ? dayjs(req.interviewDate) : null,
  interviewLocation: req.interviewLocation ?? '',
});

// ─── Manager form values ──────────────────────────────────────────────────────

interface ManagerFormValues {
  handlerOrg: HandlerOrg | '';
  nextSteps: string;
  nextStepsDate: dayjs.Dayjs | null;
  handlingEndDate: dayjs.Dayjs | null;
  checkStatus: CheckStatus | '';
}

// ─── PDF helper ───────────────────────────────────────────────────────────────

const openPdfBlob = (source: File | Blob) => {
  const blob = new Blob([source], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 300_000);
};

// ─── Component ────────────────────────────────────────────────────────────────

const RequestDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user, isManager, isClient } = useAuth();
  const { addNotification } = useNotifications();
  const { data: requests = [], isLoading, isError } = useRequests();
  const { mutateAsync: updateReq, isPending } = useUpdateRequest();
  const [notificationApi, notificationContextHolder] = notification.useNotification();
  const [modalApi, modalContextHolder] = Modal.useModal();

  const request: NoSecretsRequest | undefined = requests.find((r) => r.id === id);

  const [infoSheetFileList, setInfoSheetFileList] = useState<UploadFile[]>([]);
  const [requestFiles, setRequestFiles] = useState<RequestFile[]>([]);
  const [partAEditing, setPartAEditing] = useState(false);
  const [deletedHistorySpIds, setDeletedHistorySpIds] = useState<Set<number>>(new Set());

  const { control, handleSubmit, reset, watch, formState: { isSubmitting } } = useForm<ManagerFormValues>({
    defaultValues: {
      handlerOrg: '',
      nextSteps: '',
      nextStepsDate: null,
      handlingEndDate: null,
      checkStatus: '',
    },
  });

  const {
    control: partAControl,
    handleSubmit: partAHandleSubmit,
    reset: partAReset,
    watch: partAWatch,
    formState: { isSubmitting: partASubmitting },
  } = useForm<PartAFormValues>({
    defaultValues: {
      soldierFullName: '',
      soldierNationalId: '',
      soldierPersonalNumber: '',
      soldierRank: '',
      soldierRole: '',
      soldierAge: null,
      serviceType: '',
      postingUnit: '',
      orgGroup: '',
      soldierPhone: '',
      commanderName: '',
      commanderPhone: '',
      requiredClearanceLevel: '',
      urgency: '',
      requestedCheckType: '',
      interviewDate: null,
      interviewLocation: '',
    },
  });

  const watchedNationalId = partAWatch('soldierNationalId');
  const partADuplicate = useMemo(
    () =>
      partAEditing
        ? requests.find(
            (r) =>
              r.id !== id &&
              r.soldierNationalId === watchedNationalId &&
              !TERMINAL_STATUSES.includes(r.checkStatus),
          )
        : undefined,
    [partAEditing, watchedNationalId, requests, id],
  );

  // Populate forms when request loads / changes
  useEffect(() => {
    if (request) {
      reset({
        handlerOrg: request.handlerOrg ?? '',
        nextSteps: request.nextSteps ?? '',
        nextStepsDate: request.nextStepsDate ? dayjs(request.nextStepsDate) : null,
        handlingEndDate: request.handlingEndDate ? dayjs(request.handlingEndDate) : null,
        checkStatus: request.checkStatus,
      });
      partAReset(toPartADefaults(request));
    }
  }, [request?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch attached files when request changes
  useEffect(() => {
    if (request) {
      backend.getFilesForRequest(request.id).then(setRequestFiles).catch(() => setRequestFiles([]));
    }
  }, [request?.id]);

  // Record access log once per request id
  useEffect(() => {
    if (request && user) {
      logAccess({
        userName: user.name,
        userRole: user.title,
        action: 'צפייה בבקשה',
        requestNumber: request.requestNumber,
        requestId: request.id,
      });
    }
    // Only fire when the request id changes (i.e. navigating to a different request)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id]);

  const currentFormStatus = watch('checkStatus');

  // ── Submit manager response ────────────────────────────────────────────────

  const onManagerSubmit = async (values: ManagerFormValues) => {
    if (!request) return;

    const fileToUpload = infoSheetFileList[0]?.originFileObj;

    // Detect Part B field changes
    const changes: Array<{ label: string; value: string }> = [];
    if ((values.handlerOrg || '') !== (request.handlerOrg || ''))
      changes.push({ label: 'גורם מטפל', value: values.handlerOrg || '(הוסר)' });
    if ((values.nextSteps || '') !== (request.nextSteps || ''))
      changes.push({ label: 'צעדים הבאים', value: values.nextSteps || '(נמחק)' });
    const existingNextStepsDate = request.nextStepsDate ? dayjs(request.nextStepsDate).format('YYYY-MM-DD') : '';
    const newNextStepsDate = values.nextStepsDate?.format('YYYY-MM-DD') ?? '';
    if (existingNextStepsDate !== newNextStepsDate)
      changes.push({ label: 'תאריך צעד הבא', value: values.nextStepsDate?.format('DD/MM/YYYY') ?? '(הוסר)' });
    const existingHandlingEndDate = request.handlingEndDate ? dayjs(request.handlingEndDate).format('YYYY-MM-DD') : '';
    const newHandlingEndDate = values.handlingEndDate?.format('YYYY-MM-DD') ?? '';
    if (existingHandlingEndDate !== newHandlingEndDate)
      changes.push({ label: 'תאריך סיום טיפול', value: values.handlingEndDate?.format('DD/MM/YYYY') ?? '(הוסר)' });
    const statusChanged = values.checkStatus && values.checkStatus !== request.checkStatus;
    if (statusChanged)
      changes.push({ label: 'סטטוס', value: values.checkStatus as string });

    const newHistoryEntry: StatusHistoryEntry | null = changes.length > 0
      ? {
          status: (values.checkStatus as CheckStatus) || request.checkStatus,
          changedAt: new Date(),
          changedBy: user?.name ?? '',
          note: buildChangeSummary(changes),
        }
      : null;

    const newHistory = newHistoryEntry
      ? [...request.statusHistory, newHistoryEntry]
      : request.statusHistory;

    // Extracted save — throws on error so the confirm modal stays open
    const executeSave = async () => {
      try {
        if (fileToUpload) {
          const uploadedFile = await backend.uploadInfoSheet(request.id, fileToUpload);
          setRequestFiles((prev) => [...prev, uploadedFile]);
          setInfoSheetFileList([]);
        }
        await updateReq({
          id: request.id,
          updates: {
            handlerOrg: (values.handlerOrg as HandlerOrg) || undefined,
            nextSteps: values.nextSteps || undefined,
            nextStepsDate: values.nextStepsDate?.toDate(),
            handlingEndDate: values.handlingEndDate?.toDate(),
            checkStatus: (values.checkStatus as CheckStatus) || request.checkStatus,
            ...(newHistoryEntry ? { statusHistory: newHistory } : {}),
          },
        });
      } catch (err) {
        message.error(err instanceof Error ? err.message : 'שגיאה בשמירת הבקשה. נסה שוב.');
        throw err;
      }

      if (statusChanged) {
        addNotification({
          type: 'status_change',
          title: 'עדכון סטטוס בקשה',
          body: `סטטוס בקשה שונה מ"${request.checkStatus}" ל"${values.checkStatus}"`,
          requestId: request.id,
          requestNumber: request.requestNumber,
        });
        logEmail({
          to: `${request.requesterName}@mil.il`,
          subject: `עדכון סטטוס — בקשה ${request.requestNumber}`,
          body: `סטטוס הבקשה עבור ${request.soldierFullName} עודכן מ"${request.checkStatus}" ל"${values.checkStatus}" על ידי ${user?.name ?? ''}.`,
          requestNumber: request.requestNumber,
          type: 'status_change',
        });
      }
      logAccess({
        userName: user?.name ?? '',
        userRole: user?.title ?? '',
        action: 'עדכון בקשה',
        requestNumber: request.requestNumber,
        requestId: request.id,
      });
      notificationApi.success({
        message: 'עודכן בהצלחה',
        description: 'פרטי הבקשה נשמרו בהצלחה',
        placement: 'topLeft',
        duration: 3,
      });
    };

    const willClose = !!statusChanged && TERMINAL_STATUSES.includes(values.checkStatus as CheckStatus);

    if (willClose) {
      modalApi.confirm({
        title: 'סגירת הבקשה',
        content: `שינוי הסטטוס ל״${values.checkStatus}״ יסגור את הבקשה — לאחר מכן לא ניתן יהיה לערוך אותה. האם להמשיך?`,
        okText: 'כן, שנה סטטוס',
        cancelText: 'ביטול',
        okButtonProps: { danger: true },
        centered: true,
        onOk: executeSave,
      });
    } else {
      await executeSave();
    }
  };

  // ── Submit Part A edits (manager only) ───────────────────────────────────

  const onPartASubmit = async (values: PartAFormValues) => {
    if (!request) return;

    // Detect Part A field changes
    const changes: Array<{ label: string; value: string }> = [];
    if (values.soldierFullName !== request.soldierFullName)
      changes.push({ label: 'שם חייל', value: values.soldierFullName });
    if (values.soldierNationalId !== request.soldierNationalId)
      changes.push({ label: 'מספר זהות', value: values.soldierNationalId });
    if (values.soldierPersonalNumber !== request.soldierPersonalNumber)
      changes.push({ label: 'מספר אישי', value: values.soldierPersonalNumber });
    if ((values.soldierRank || '') !== (request.soldierRank || ''))
      changes.push({ label: 'דרגה', value: values.soldierRank as string });
    if (values.soldierRole !== request.soldierRole)
      changes.push({ label: 'תפקיד', value: values.soldierRole });
    if ((values.soldierAge ?? 0) !== request.soldierAge)
      changes.push({ label: 'גיל', value: String(values.soldierAge) });
    if ((values.serviceType || '') !== (request.serviceType || ''))
      changes.push({ label: 'סוג שירות', value: values.serviceType as string });
    if (values.postingUnit !== request.postingUnit)
      changes.push({ label: 'יחידת שיוך', value: values.postingUnit });
    if (values.orgGroup !== request.orgGroup)
      changes.push({ label: 'גיס / אוגדה', value: values.orgGroup });
    if ((values.soldierPhone || '') !== (request.soldierPhone || ''))
      changes.push({ label: 'טלפון חייל', value: values.soldierPhone });
    if (values.commanderName !== request.commanderName)
      changes.push({ label: 'שם המפקד', value: values.commanderName });
    if ((values.commanderPhone || '') !== (request.commanderPhone || ''))
      changes.push({ label: 'טלפון מפקד', value: values.commanderPhone });
    if (String(values.requiredClearanceLevel || '') !== String(request.requiredClearanceLevel || ''))
      changes.push({ label: 'רמת סיווג', value: `רמה ${values.requiredClearanceLevel}` });
    if ((values.urgency || '') !== (request.urgency || ''))
      changes.push({ label: 'דחיפות', value: values.urgency as string });
    if ((values.requestedCheckType || '') !== (request.requestedCheckType || ''))
      changes.push({ label: 'סוג בדיקה', value: values.requestedCheckType as string });
    const oldInterviewDate = request.interviewDate ? dayjs(request.interviewDate).format('YYYY-MM-DD') : '';
    const newInterviewDate = values.interviewDate?.format('YYYY-MM-DD') ?? '';
    if (oldInterviewDate !== newInterviewDate)
      changes.push({ label: 'תאריך תג"ב', value: values.interviewDate?.format('DD/MM/YYYY') ?? '(הוסר)' });
    if ((values.interviewLocation || '') !== (request.interviewLocation || ''))
      changes.push({ label: 'מקום ראיון', value: values.interviewLocation || '(הוסר)' });

    if (changes.length === 0) {
      setPartAEditing(false);
      return;
    }

    const historyEntry: StatusHistoryEntry = {
      status: request.checkStatus,
      changedAt: new Date(),
      changedBy: user?.name ?? '',
      note: buildChangeSummary(changes),
    };
    const newHistory = [...request.statusHistory, historyEntry];

    try {
      await updateReq({
        id: request.id,
        updates: {
          soldierFullName: values.soldierFullName,
          soldierNationalId: values.soldierNationalId,
          soldierPersonalNumber: values.soldierPersonalNumber,
          soldierRank: values.soldierRank as SoldierRank,
          soldierRole: values.soldierRole,
          soldierAge: values.soldierAge ?? request.soldierAge,
          serviceType: values.serviceType as ServiceType,
          postingUnit: values.postingUnit,
          orgGroup: values.orgGroup,
          soldierPhone: values.soldierPhone,
          commanderName: values.commanderName,
          commanderPhone: values.commanderPhone,
          requiredClearanceLevel: values.requiredClearanceLevel as ClearanceLevel,
          urgency: values.urgency as Urgency,
          requestedCheckType: values.requestedCheckType as RequestedCheckType,
          interviewDate: values.interviewDate?.toDate() ?? undefined,
          interviewLocation: (values.interviewLocation as InterviewLocation) || undefined,
          statusHistory: newHistory,
        },
      });
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'שגיאה בשמירת הבקשה. נסה שוב.');
      return;
    }

    setPartAEditing(false);
    logAccess({
      userName: user?.name ?? '',
      userRole: user?.title ?? '',
      action: 'עדכון בקשה',
      requestNumber: request.requestNumber,
      requestId: request.id,
    });
    notificationApi.success({
      message: 'עודכן בהצלחה',
      description: 'פרטי חלק א׳ נשמרו בהצלחה',
      placement: 'topLeft',
      duration: 3,
    });
  };

  // ── Delete history entry (manager soft-delete) ────────────────────────────

  const handleDeleteHistoryEntry = (spId: number) => {
    modalApi.confirm({
      title: 'מחיקת רשומת היסטוריה',
      content: 'הרשומה תסומן כמחוקה ולא תוצג לקב״מ. האם להמשיך?',
      okText: 'כן, מחק',
      cancelText: 'ביטול',
      okButtonProps: { danger: true },
      centered: true,
      onOk: async () => {
        try {
          await backend.deleteHistoryEntry(spId);
          setDeletedHistorySpIds((prev) => new Set([...prev, spId]));
        } catch {
          message.error('שגיאה במחיקת הרשומה. נסה שוב.');
          throw new Error('delete failed');
        }
      },
    });
  };

  // ── Loading / not found ────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="request-detail-page request-detail-page--loading">
        <Spin size="large" />
        <span>טוען בקשה…</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="request-detail-page request-detail-page--not-found">
        <p>שגיאה בטעינת הבקשה. אנא רענן ונסה שוב.</p>
        <Button onClick={() => navigate('/requests')}>חזרה לרשימה</Button>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="request-detail-page request-detail-page--not-found">
        <p>הבקשה לא נמצאה.</p>
        <Button onClick={() => navigate('/requests')}>חזרה לרשימה</Button>
      </div>
    );
  }

  if (isClient && !user?.orgGroups?.includes(request.orgGroup)) {
    return (
      <div className="request-detail-page request-detail-page--not-found">
        <p>אין הרשאה לצפות בבקשה זו.</p>
        <Button onClick={() => navigate('/requests')}>חזרה לרשימה</Button>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  const isActive = !TERMINAL_STATUSES.includes(request.checkStatus);

  return (
    <div className="request-detail-page">
      {notificationContextHolder}
      {modalContextHolder}
      {/* Header */}
      <div className="request-detail-page__header">
        <button
          className="request-detail-page__back"
          onClick={() => navigate('/requests')}
          aria-label="חזרה לרשימה"
        >
          <LeftOutlined />
          <span>חזרה לרשימה</span>
        </button>

        <div className="request-detail-page__header-meta">
          <h2 className="request-detail-page__number">{request.requestNumber}</h2>
          <span className={cn(STATUS_CLASS[request.checkStatus])}>
            {request.checkStatus}
          </span>
        </div>

        <p className="request-detail-page__opened">
          נפתחה: {dayjs(request.openedAt).format('DD/MM/YYYY')} | מגיש: {request.requesterName}
        </p>
      </div>

      {!isActive && (
        <div className="detail-card detail-card--closed-notice" role="status">
          <span className="req-badge req-badge--inactive" style={{ fontSize: 12 }}>לא פעיל</span>
          <span className="detail-card__closed-text">
            הבקשה סגורה ואינה ניתנת לעריכה — סטטוס: <strong>{request.checkStatus}</strong>
          </span>
        </div>
      )}

      {/* ── Client section ────────────────────────────────────────────────── */}
      <div className="detail-card">
        <h3 className="detail-card__title">
          <EditOutlined aria-hidden="true" /> חלק א׳ — פרטי מגיש הבקשה
          {isManager && isActive && !partAEditing && (
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => setPartAEditing(true)}
              style={{ marginInlineStart: 'auto' }}
            >
              עריכה
            </Button>
          )}
        </h3>

        {partAEditing && isManager && isActive ? (
          <form onSubmit={partAHandleSubmit(onPartASubmit)} noValidate>
            <div className="detail-card__section-label">פרטי החייל</div>
            <div className="detail-grid">
              <div className="ns-form-item">
                <label className="ns-form-item__label">שם מלא</label>
                <Controller name="soldierFullName" control={partAControl} render={({ field }) => <Input {...field} />} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">מספר זהות</label>
                <Controller name="soldierNationalId" control={partAControl} render={({ field }) => <Input {...field} status={partADuplicate ? 'error' : ''} />} />
                {partADuplicate && (
                  <Alert
                    type="error"
                    showIcon
                    message={`קיימת בקשה פתוחה עבור חייל זה (${partADuplicate.requestNumber}) בסטטוס "${partADuplicate.checkStatus}"`}
                    style={{ marginTop: 4 }}
                  />
                )}
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">מספר אישי</label>
                <Controller name="soldierPersonalNumber" control={partAControl} render={({ field }) => <Input {...field} />} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">דרגה</label>
                <Controller name="soldierRank" control={partAControl} render={({ field }) => (
                  <Select {...field} options={SOLDIER_RANKS.map((r) => ({ value: r, label: r }))} style={{ width: '100%' }} />
                )} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">תפקיד</label>
                <Controller name="soldierRole" control={partAControl} render={({ field }) => <Input {...field} />} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">גיל</label>
                <Controller name="soldierAge" control={partAControl} render={({ field }) => (
                  <InputNumber {...field} min={18} max={99} style={{ width: '100%' }} />
                )} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">סוג שירות</label>
                <Controller name="serviceType" control={partAControl} render={({ field }) => (
                  <Select {...field} options={SERVICE_TYPES.map((s) => ({ value: s, label: s }))} style={{ width: '100%' }} />
                )} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">יחידת שיוך</label>
                <Controller name="postingUnit" control={partAControl} render={({ field }) => <Input {...field} />} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">גיס / אוגדה</label>
                <Controller name="orgGroup" control={partAControl} render={({ field }) => <Input {...field} />} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">טלפון חייל</label>
                <Controller name="soldierPhone" control={partAControl} render={({ field }) => <Input {...field} />} />
              </div>
            </div>

            <div className="detail-card__section-label">פרטי המפקד</div>
            <div className="detail-grid">
              <div className="ns-form-item">
                <label className="ns-form-item__label">שם המפקד</label>
                <Controller name="commanderName" control={partAControl} render={({ field }) => <Input {...field} />} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">טלפון מפקד</label>
                <Controller name="commanderPhone" control={partAControl} render={({ field }) => <Input {...field} />} />
              </div>
            </div>

            <div className="detail-card__section-label">פרטי הבקשה</div>
            <div className="detail-grid">
              <div className="ns-form-item">
                <label className="ns-form-item__label">רמת סיווג נדרשת</label>
                <Controller name="requiredClearanceLevel" control={partAControl} render={({ field }) => (
                  <Select {...field} options={CLEARANCE_LEVELS.map((l) => ({ value: l, label: `רמה ${l}` }))} style={{ width: '100%' }} />
                )} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">דחיפות</label>
                <Controller name="urgency" control={partAControl} render={({ field }) => (
                  <Select {...field} options={URGENCIES.map((u) => ({ value: u, label: u }))} style={{ width: '100%' }} />
                )} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">סוג בדיקה</label>
                <Controller name="requestedCheckType" control={partAControl} render={({ field }) => (
                  <Select {...field} options={REQUESTED_CHECK_TYPES.map((t) => ({ value: t, label: t }))} style={{ width: '100%' }} />
                )} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">תאריך גמר ביצוע (תג&quot;ב)</label>
                <Controller name="interviewDate" control={partAControl} render={({ field }) => (
                  <DatePicker {...field} format="DD/MM/YYYY" placeholder="בחר תאריך" style={{ width: '100%' }} />
                )} />
              </div>
              <div className="ns-form-item">
                <label className="ns-form-item__label">העדפה מקום ראיון</label>
                <Controller name="interviewLocation" control={partAControl} render={({ field }) => (
                  <Select {...field} allowClear options={INTERVIEW_LOCATIONS.map((l) => ({ value: l, label: l }))} style={{ width: '100%' }} placeholder="בחר מיקום" />
                )} />
              </div>
            </div>

            <div className="detail-card__actions" style={{ gap: 8, display: 'flex' }}>
              <Button
                type="primary"
                htmlType="submit"
                loading={partASubmitting || isPending}
                disabled={partASubmitting || isPending || !!partADuplicate}
                icon={<CheckCircleOutlined />}
              >
                שמור שינויים
              </Button>
              <Button
                onClick={() => { setPartAEditing(false); partAReset(toPartADefaults(request)); }}
                disabled={partASubmitting || isPending}
              >
                ביטול
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="detail-card__section-label">פרטי החייל</div>
            <div className="detail-grid">
              <DetailField label="שם מלא" value={request.soldierFullName} />
              <DetailField label="מספר זהות" value={request.soldierNationalId} />
              <DetailField label="מספר אישי" value={request.soldierPersonalNumber} />
              <DetailField label="דרגה" value={request.soldierRank} />
              <DetailField label="תפקיד" value={request.soldierRole} />
              <DetailField label="גיל" value={String(request.soldierAge)} />
              <DetailField label="סוג שירות" value={request.serviceType} />
              <DetailField label="יחידת שיוך" value={request.postingUnit} />
              <DetailField label="גיס / אוגדה" value={request.orgGroup} />
              <DetailField label="טלפון חייל" value={request.soldierPhone || '—'} />
            </div>

            <div className="detail-card__section-label">פרטי המפקד</div>
            <div className="detail-grid">
              <DetailField label="שם המפקד" value={request.commanderName} />
              <DetailField label="טלפון מפקד" value={request.commanderPhone || '—'} />
            </div>

            <div className="detail-card__section-label">פרטי הבקשה</div>
            <div className="detail-grid">
              <DetailField label="רמת סיווג נדרשת" value={`רמה ${request.requiredClearanceLevel}`} />
              <DetailField label="דחיפות" value={request.urgency} />
              <DetailField label="סוג בדיקה" value={request.requestedCheckType} />
              <DetailField
                label='תאריך גמר ביצוע (תג"ב)'
                value={request.interviewDate ? dayjs(request.interviewDate).format('DD/MM/YYYY') : '—'}
              />
              <DetailField label="העדפה מקום ראיון" value={request.interviewLocation ?? '—'} />
            </div>
          </>
        )}

        {isManager && (
          <div className="ns-form-item detail-upload-section">
            <label className="ns-form-item__label">
              מידע עלון לנבדק<span className="ns-form-item__required"> *</span>
              <span className="ns-form-item__hint"> (PDF בלבד)</span>
            </label>
            {requestFiles.map((f) => (
              <div key={f.id} style={{ marginBottom: 4, display: 'inline-flex', alignItems: 'center', gap: 0, background: 'var(--ns-bg-secondary)', borderRadius: 6, padding: '4px 8px' }}>
                <a
                  href={f.absoluteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="detail-upload-section__file-link"
                  style={{ marginInlineEnd: 10 }}
                >
                  <FileOutlined /> {f.fileName}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    modalApi.confirm({
                      title: 'מחיקת קובץ',
                      content: `האם אתה בטוח שברצונך למחוק את "${f.fileName}"?`,
                      okText: 'כן, מחק',
                      cancelText: 'ביטול',
                      okButtonProps: { danger: true },
                      centered: true,
                      onOk: async () => {
                        try {
                          await backend.deleteFile(f.id);
                          setRequestFiles((prev) => prev.filter((x) => x.id !== f.id));
                        } catch {
                          notificationApi.error({
                            message: 'שגיאה במחיקת הקובץ',
                            description: 'לא ניתן למחוק את הקובץ. נסה שוב.',
                            placement: 'topLeft',
                            duration: 5,
                          });
                        }
                      },
                    });
                  }}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px 6px', color: 'var(--ns-text-tertiary)', lineHeight: 1, display: 'flex', alignItems: 'center', borderRadius: 4 }}
                  title="מחק קובץ"
                >
                  <CloseOutlined style={{ fontSize: 12 }} />
                </button>
              </div>
            ))}
            <Upload
              fileList={infoSheetFileList}
              accept=".pdf"
              beforeUpload={(file: RcFile) => {
                setInfoSheetFileList([{
                  uid: file.uid,
                  name: file.name,
                  status: 'done',
                  originFileObj: file,
                } as UploadFile]);
                return false;
              }}
              onRemove={() => setInfoSheetFileList([])}
              onPreview={(file) => {
                if (file.originFileObj) openPdfBlob(file.originFileObj);
              }}
              maxCount={1}
            >
              <Button icon={<UploadOutlined />} style={{ marginTop: requestFiles.length > 0 ? 8 : 0 }}>
                {requestFiles.length > 0 ? 'הוסף קובץ' : 'העלה קובץ'}
              </Button>
            </Upload>
          </div>
        )}
      </div>

      {/* ── Manager section ───────────────────────────────────────────────── */}
      <div className={cn('detail-card', 'detail-card--manager', { 'detail-card--readonly': !isManager || !isActive })}>
        <h3 className="detail-card__title">
          <SyncOutlined aria-hidden="true" /> חלק ב׳ — תגובת רמ&quot;ד התאמה ביטחונית
        </h3>

        {isManager && isActive ? (
          <form onSubmit={handleSubmit(onManagerSubmit)} noValidate>
            <div className="detail-grid">
              <div className="ns-form-item">
                <label className="ns-form-item__label">גורם מטפל</label>
                <Controller
                  name="handlerOrg"
                  control={control}
                  render={({ field }) => (
                    <Select
                      {...field}
                      placeholder="בחר גורם"
                      allowClear
                      options={HANDLER_ORGS.map((o) => ({ value: o, label: o }))}
                      style={{ width: '100%' }}
                    />
                  )}
                />
              </div>

              <div className="ns-form-item">
                <label className="ns-form-item__label">
                  סטטוס<span className="ns-form-item__required"> *</span>
                </label>
                <Controller
                  name="checkStatus"
                  control={control}
                  rules={{ required: true }}
                  render={({ field }) => (
                    <Select
                      {...field}
                      placeholder="בחר סטטוס"
                      options={CHECK_STATUSES.map((s) => ({ value: s, label: s }))}
                      style={{ width: '100%' }}
                    />
                  )}
                />
              </div>

              <div className="ns-form-item detail-grid__full">
                <label className="ns-form-item__label">צעדים הבאים</label>
                <Controller
                  name="nextSteps"
                  control={control}
                  render={({ field }) => (
                    <Input.TextArea
                      {...field}
                      placeholder="תיאור הצעדים הבאים בתהליך…"
                      rows={3}
                    />
                  )}
                />
              </div>

              <div className="ns-form-item">
                <label className="ns-form-item__label">תאריך צעד הבא</label>
                <Controller
                  name="nextStepsDate"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      {...field}
                      format="DD/MM/YYYY"
                      placeholder="בחר תאריך"
                      style={{ width: '100%' }}
                    />
                  )}
                />
              </div>

              <div className="ns-form-item">
                <label className="ns-form-item__label">תאריך סיום טיפול</label>
                <Controller
                  name="handlingEndDate"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      {...field}
                      format="DD/MM/YYYY"
                      placeholder="בחר תאריך"
                      style={{ width: '100%' }}
                    />
                  )}
                />
              </div>
            </div>

            {/* Status change indicator */}
            {currentFormStatus && currentFormStatus !== request.checkStatus && (
              <div className="detail-card__status-change-hint">
                <ClockCircleOutlined aria-hidden="true" />
                שינוי סטטוס מ&quot;{request.checkStatus}&quot; ל&quot;{currentFormStatus}&quot; יירשם בהיסטוריה
              </div>
            )}

            <div className="detail-card__actions">
              <Button
                type="primary"
                htmlType="submit"
                loading={isSubmitting || isPending}
                disabled={isSubmitting || isPending}
                icon={<CheckCircleOutlined />}
              >
                עדכן תגובה
              </Button>
            </div>
          </form>
        ) : (
          /* Read-only view for non-managers */
          <div className="detail-grid">
            <DetailField label="גורם מטפל" value={request.handlerOrg ?? '—'} />
            <div className="detail-field">
              <span className="detail-field__label">מידע עלון לנבדק</span>
              <span className="detail-field__value">
                {requestFiles.length > 0
                  ? requestFiles.map((f) => (
                      <a key={f.id} href={f.absoluteUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline', display: 'block' }}>
                        <FileOutlined /> {f.fileName}
                      </a>
                    ))
                  : '—'}
              </span>
            </div>
            <DetailField label="סטטוס נוכחי" value={request.checkStatus} />
            <DetailField label="צעדים הבאים" value={request.nextSteps ?? '—'} />
            <DetailField
              label="תאריך צעד הבא"
              value={request.nextStepsDate ? dayjs(request.nextStepsDate).format('DD/MM/YYYY') : '—'}
            />
            <DetailField
              label="תאריך סיום טיפול"
              value={request.handlingEndDate ? dayjs(request.handlingEndDate).format('DD/MM/YYYY') : '—'}
            />
          </div>
        )}
      </div>

      {/* ── Status history timeline ───────────────────────────────────────── */}
      <div className="detail-card">
        <h3 className="detail-card__title">
          <ClockCircleOutlined aria-hidden="true" /> היסטוריית סטטוס
        </h3>

        <Timeline
          className="status-timeline"
          items={[...request.statusHistory]
            .reverse()
            .filter((entry) => {
              const isDeleted = entry.spId != null && deletedHistorySpIds.has(entry.spId);
              return isManager || !isDeleted;
            })
            .map((entry) => {
              const isDeleted = entry.spId != null && deletedHistorySpIds.has(entry.spId);
              return {
                color: isDeleted ? '#6b7280' : STATUS_TIMELINE_COLOR[entry.status],
                children: (
                  <div className={cn('status-timeline__entry', { 'status-timeline__entry--deleted': isDeleted })}>
                    <div className="status-timeline__top">
                      <span className={cn(STATUS_CLASS[entry.status], 'status-timeline__badge')}>
                        {entry.status}
                      </span>
                      <span className="status-timeline__date">
                        {dayjs(entry.changedAt).format('DD/MM/YYYY HH:mm')}
                      </span>
                      {isManager && isDeleted && (
                        <span className="status-timeline__deleted-label">נמחק</span>
                      )}
                      {isManager && !isDeleted && entry.spId != null && (
                        <button
                          type="button"
                          className="status-timeline__delete-btn"
                          onClick={() => handleDeleteHistoryEntry(entry.spId!)}
                          title="סמן כמחוק"
                        >
                          <DeleteOutlined />
                        </button>
                      )}
                    </div>
                    <span className="status-timeline__by">עודכן על ידי: {entry.changedBy}</span>
                    {entry.note && (
                      <p className="status-timeline__note">{entry.note}</p>
                    )}
                  </div>
                ),
              };
            })}
        />
      </div>
    </div>
  );
};

export default RequestDetailPage;
