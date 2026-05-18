import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  DatePicker,
  Drawer,
  Input,
  Select,
  Spin,
  Upload,
} from 'antd';
import type { UploadFile, RcFile } from 'antd/es/upload/interface';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileAddOutlined,
  FileOutlined,
  FileTextOutlined,
  LeftOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import { Controller, useForm } from 'react-hook-form';
import dayjs from 'dayjs';
import cn from 'classnames';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationsContext';
import { useAddRequest } from '../hooks/useAddRequest';
import { useRequests } from '../hooks/useRequests';
import { backend } from '../api/backend';
import { generateRequestNumber } from '../utils/requestNumber';
import { logEmail } from '../utils/emailLog';
import { logAccess } from '../utils/accessLog';
import {
  CLEARANCE_LEVELS,
  INTERVIEW_LOCATIONS,
  REQUESTED_CHECK_TYPES,
  SERVICE_TYPES,
  SOLDIER_RANKS,
  TERMINAL_STATUSES,
  URGENCIES,
  type ClearanceLevel,
  type InterviewLocation,
  type NoSecretsRequest,
  type OrgGroup,
  type RequestedCheckType,
  type ServiceType,
  type SoldierRank,
  type Urgency,
} from '../types/noSecrets';

// ─── Form values type ─────────────────────────────────────────────────────────

interface FormValues {
  soldierFullName: string;
  soldierNationalId: string;
  soldierPersonalNumber: string;
  soldierRank: SoldierRank | '';
  soldierRole: string;
  soldierBirthDate: dayjs.Dayjs | null;
  serviceType: ServiceType | '';
  postingUnit: string;
  orgGroup: OrgGroup | '';
  soldierPhone: string;
  commanderName: string;
  commanderPhone: string;
  requiredClearanceLevel: ClearanceLevel | '';
  urgency: Urgency | '';
  requestedCheckType: RequestedCheckType | '';
  interviewDate: dayjs.Dayjs | null;
  interviewLocation: InterviewLocation | '';
}

// ─── FormItem wrapper ─────────────────────────────────────────────────────────

interface FormItemProps {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

const FormItem: React.FC<FormItemProps> = ({ label, error, required, children, className }) => (
  <div className={cn('ns-form-item', { 'ns-form-item--error': !!error }, className)}>
    <label className="ns-form-item__label">
      {label}
      {required && <span className="ns-form-item__required" aria-hidden="true"> *</span>}
    </label>
    {children}
    {error && (
      <span className="ns-form-item__error-msg" role="alert">
        {error}
      </span>
    )}
  </div>
);

// ─── Submitted panel content ──────────────────────────────────────────────────

interface SubmitPanelProps {
  request: NoSecretsRequest;
  onClose: () => void;
  onGoToList: () => void;
}

const SubmitPanel: React.FC<SubmitPanelProps> = ({ request, onClose, onGoToList }) => (
  <div className="submit-panel">
    <div className="submit-panel__top">
      <div className="submit-panel__success-icon" aria-hidden="true">
        <CheckCircleOutlined />
      </div>
      <div>
        <h3 className="submit-panel__success-title">הבקשה נשלחה בהצלחה</h3>
        <p className="submit-panel__request-num">{request.requestNumber}</p>
      </div>
    </div>

    <div className="submit-panel__status-row">
      <ClockCircleOutlined className="submit-panel__status-icon" aria-hidden="true" />
      <span className="submit-panel__status-text">
        ממתין לתגובה של רמ&quot;ד התאמה ביטחונית
      </span>
    </div>

    <div className="submit-panel__summary">
      <div className="submit-panel__summary-item">
        <span className="submit-panel__summary-key">חייל</span>
        <span className="submit-panel__summary-val">{request.soldierFullName}</span>
      </div>
      <div className="submit-panel__summary-item">
        <span className="submit-panel__summary-key">יחידה / גיס</span>
        <span className="submit-panel__summary-val">{request.orgGroup}</span>
      </div>
      <div className="submit-panel__summary-item">
        <span className="submit-panel__summary-key">רמת סיווג</span>
        <span className="submit-panel__summary-val">רמה {request.requiredClearanceLevel}</span>
      </div>
      <div className="submit-panel__summary-item">
        <span className="submit-panel__summary-key">סוג בדיקה</span>
        <span className="submit-panel__summary-val">{request.requestedCheckType}</span>
      </div>
      <div className="submit-panel__summary-item">
        <span className="submit-panel__summary-key">דחיפות</span>
        <span className="submit-panel__summary-val">{request.urgency}</span>
      </div>
      <div className="submit-panel__summary-item">
        <span className="submit-panel__summary-key">תאריך הגשה</span>
        <span className="submit-panel__summary-val">
          {dayjs(request.openedAt).format('DD/MM/YYYY')}
        </span>
      </div>
    </div>

    <div className="submit-panel__actions">
      <Button type="primary" onClick={onGoToList} icon={<FileTextOutlined />}>
        לרשימת הבקשות
      </Button>
      <Button onClick={onClose}>סגור</Button>
    </div>
  </div>
);

// ─── Page component ───────────────────────────────────────────────────────────

const NewRequestPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isClient, availableOrgGroups } = useAuth();
  const { addNotification } = useNotifications();
  const { mutateAsync: addRequest, isPending } = useAddRequest();
  const { data: requests = [] } = useRequests();

  const [submittedRequest, setSubmittedRequest] = useState<NoSecretsRequest | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pdfFileList, setPdfFileList] = useState<UploadFile[]>([]);

  // Auto-generated values (displayed read-only)
  const requestNumber = useMemo(() => generateRequestNumber(), []);
  const openedAt = useMemo(() => dayjs(), []);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      soldierFullName: '',
      soldierNationalId: '',
      soldierPersonalNumber: '',
      soldierRank: '',
      soldierRole: '',
      soldierBirthDate: null,
      serviceType: '',
      postingUnit: '',
      orgGroup: user?.orgGroups[0] ?? '',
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

  const watchedBirthDate = watch('soldierBirthDate');
  const computedAge = watchedBirthDate ? dayjs().diff(watchedBirthDate, 'year') : null;

  const watchedId = watch('soldierNationalId');
  const duplicateRequest = useMemo(
    () =>
      watchedId && /^\d{7,9}$/.test(watchedId)
        ? (requests.find(
            (r) => r.soldierNationalId === watchedId && !TERMINAL_STATUSES.includes(r.checkStatus),
          ) ?? null)
        : null,
    [requests, watchedId],
  );

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    const newRequest: NoSecretsRequest = {
      id: `req-${Date.now()}`,
      requestNumber,
      openedAt: openedAt.toDate(),
      requesterName: user?.name ?? '',
      soldierFullName: values.soldierFullName,
      soldierNationalId: values.soldierNationalId,
      soldierPersonalNumber: values.soldierPersonalNumber,
      soldierRank: values.soldierRank as SoldierRank,
      soldierRole: values.soldierRole,
      soldierAge: values.soldierBirthDate ? dayjs().diff(values.soldierBirthDate, 'year') : 0,
      serviceType: values.serviceType as ServiceType,
      postingUnit: values.postingUnit,
      orgGroup: values.orgGroup as OrgGroup,
      soldierPhone: values.soldierPhone,
      commanderName: values.commanderName,
      commanderPhone: values.commanderPhone,
      requiredClearanceLevel: values.requiredClearanceLevel as ClearanceLevel,
      urgency: values.urgency as Urgency,
      requestedCheckType: values.requestedCheckType as RequestedCheckType,
      interviewDate: values.interviewDate?.toDate(),
      interviewLocation: (values.interviewLocation as InterviewLocation) || undefined,
      checkStatus: 'טרם תוחקר',
      statusHistory: [
        {
          status: 'טרם תוחקר',
          changedAt: new Date(),
          changedBy: user?.name ?? '',
        },
      ],
    };

    if (isClient && pdfFileList.length === 0) {
      setSubmitError('יש להעלות קובץ עלון מידע לנבדק לפני שליחת הבקשה.');
      return;
    }

    try {
      await addRequest(newRequest);
      const pdfFile = pdfFileList[0]?.originFileObj;
      if (pdfFile) {
        await backend.uploadInfoSheet(newRequest.id, pdfFile);
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'שגיאה בשמירת הבקשה. נסה שוב.');
      return;
    }

    addNotification({
      type: 'new_request',
      title: 'בקשה חדשה הוגשה',
      body: `בקשה עבור ${newRequest.soldierFullName} הוגשה ומחכה לטיפול`,
      requestId: newRequest.id,
      requestNumber: newRequest.requestNumber,
    });

    logEmail({
      to: `מפקד.${newRequest.commanderName}@mil.il`,
      subject: `בקשת סיווג ביטחוני חדשה — ${newRequest.requestNumber}`,
      body: `בקשה עבור חייל ${newRequest.soldierFullName} (${newRequest.orgGroup}) הוגשה על ידי ${newRequest.requesterName} ומחכה לטיפולכם.`,
      requestNumber: newRequest.requestNumber,
      type: 'new_request',
    });

    logAccess({
      userName: user?.name ?? '',
      userRole: user?.title ?? '',
      action: 'יצירת בקשה',
      requestNumber: newRequest.requestNumber,
      requestId: newRequest.id,
    });

    setSubmittedRequest(newRequest);
    setPanelOpen(true);
  };

  return (
    <div className="new-request-page">
      {/* Page header */}
      <div className="new-request-page__header">
        <button
          className="new-request-page__back"
          onClick={() => navigate('/requests')}
          aria-label="חזרה לרשימת הבקשות"
        >
          <LeftOutlined />
          <span>חזרה לרשימה</span>
        </button>
        <div className="new-request-page__header-title">
          <FileAddOutlined className="new-request-page__header-icon" aria-hidden="true" />
          <div>
            <h2 className="new-request-page__title">בקשה חדשה לסיווג ביטחוני</h2>
            <p className="new-request-page__subtitle">מילוי חלק א׳ — פרטי מגיש הבקשה</p>
          </div>
        </div>
      </div>

      {/* Form */}
      <form
        className="new-request-page__form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        aria-label="טופס בקשת סיווג"
      >
        {/* ── Auto-generated fields ─────────────────────────────────── */}
        <div className="form-card">
          <h3 className="form-card__title">פרטי הבקשה (אוטומטי)</h3>
          <div className="form-card__grid form-card__grid--3">
            <FormItem label="מספר בקשה">
              <Input value={requestNumber} readOnly className="ns-input--readonly" />
            </FormItem>
            <FormItem label="תאריך הגשה">
              <Input value={openedAt.format('DD/MM/YYYY')} readOnly className="ns-input--readonly" />
            </FormItem>
            <FormItem label="שם מגיש הבקשה">
              <Input value={user?.name ?? ''} readOnly className="ns-input--readonly" />
            </FormItem>
          </div>
        </div>

        {/* ── Soldier details ───────────────────────────────────────── */}
        <div className="form-card">
          <h3 className="form-card__title">פרטי החייל</h3>
          <div className="form-card__grid">
            <FormItem label="שם מלא" required error={errors.soldierFullName?.message}>
              <Controller
                name="soldierFullName"
                control={control}
                rules={{ required: 'שדה חובה', minLength: { value: 2, message: 'שם קצר מדי' } }}
                render={({ field }) => (
                  <Input {...field} placeholder="שם פרטי + שם משפחה" status={errors.soldierFullName ? 'error' : ''} />
                )}
              />
            </FormItem>

            <FormItem label="מספר זהות" required error={errors.soldierNationalId?.message}>
              <Controller
                name="soldierNationalId"
                control={control}
                rules={{ required: 'שדה חובה', pattern: { value: /^\d{7,9}$/, message: 'מספר זהות לא תקין (7–9 ספרות)' } }}
                render={({ field }) => (
                  <Input {...field} placeholder="000000000" maxLength={9} status={errors.soldierNationalId ? 'error' : ''} />
                )}
              />
            </FormItem>
            {duplicateRequest && (
              <Alert
                type="warning"
                showIcon
                message={`קיימת בקשה פתוחה עבור חייל זה (${duplicateRequest.requestNumber}) בסטטוס "${duplicateRequest.checkStatus}" — לא ניתן לפתוח בקשה נוספת`}
                style={{ marginBottom: 16 }}
              />
            )}

            <FormItem label="מספר אישי" required error={errors.soldierPersonalNumber?.message}>
              <Controller
                name="soldierPersonalNumber"
                control={control}
                rules={{ required: 'שדה חובה', minLength: { value: 4, message: 'מספר אישי לא תקין' } }}
                render={({ field }) => (
                  <Input {...field} placeholder="מספר אישי" status={errors.soldierPersonalNumber ? 'error' : ''} />
                )}
              />
            </FormItem>

            <FormItem label="דרגה" required error={errors.soldierRank?.message}>
              <Controller
                name="soldierRank"
                control={control}
                rules={{ required: 'שדה חובה' }}
                render={({ field }) => (
                  <Select
                    {...field}
                    placeholder="בחר דרגה"
                    options={SOLDIER_RANKS.map((r) => ({ value: r, label: r }))}
                    status={errors.soldierRank ? 'error' : ''}
                    style={{ width: '100%' }}
                  />
                )}
              />
            </FormItem>

            <FormItem label="תפקיד" required error={errors.soldierRole?.message}>
              <Controller
                name="soldierRole"
                control={control}
                rules={{ required: 'שדה חובה' }}
                render={({ field }) => (
                  <Input {...field} placeholder='מ"כ, קצין, סמג"ד...' status={errors.soldierRole ? 'error' : ''} />
                )}
              />
            </FormItem>

            <FormItem label={computedAge !== null ? `תאריך לידה (גיל: ${computedAge})` : 'תאריך לידה'} required error={errors.soldierBirthDate?.message}>
              <Controller
                name="soldierBirthDate"
                control={control}
                rules={{ required: 'שדה חובה' }}
                render={({ field }) => (
                  <DatePicker
                    {...field}
                    format={['DD/MM/YYYY', 'DD.MM.YYYY', 'DDMMYYYY']}
                    placeholder="בחר תאריך לידה"
                    disabledDate={(current) => current && current.isAfter(dayjs().subtract(16, 'year'))}
                    style={{ width: '100%' }}
                    status={errors.soldierBirthDate ? 'error' : ''}
                  />
                )}
              />
            </FormItem>

            <FormItem label="סוג שירות" required error={errors.serviceType?.message}>
              <Controller
                name="serviceType"
                control={control}
                rules={{ required: 'שדה חובה' }}
                render={({ field }) => (
                  <Select
                    {...field}
                    placeholder="בחר סוג שירות"
                    options={SERVICE_TYPES.map((s) => ({ value: s, label: s }))}
                    status={errors.serviceType ? 'error' : ''}
                    style={{ width: '100%' }}
                  />
                )}
              />
            </FormItem>

            <FormItem label="יחידת שיוך" required error={errors.postingUnit?.message}>
              <Controller
                name="postingUnit"
                control={control}
                rules={{ required: 'שדה חובה' }}
                render={({ field }) => (
                  <Input {...field} placeholder='גדוד 13, מטה פיקוד...' status={errors.postingUnit ? 'error' : ''} />
                )}
              />
            </FormItem>

            <FormItem label="גיס / אוגדה" required error={errors.orgGroup?.message}>
              <Controller
                name="orgGroup"
                control={control}
                rules={{ required: 'שדה חובה' }}
                render={({ field }) =>
                  isClient ? (
                    <Input {...field} disabled />
                  ) : (
                    <Select
                      {...field}
                      placeholder="בחר גיס"
                      options={availableOrgGroups.map((o) => ({ value: o, label: o }))}
                      status={errors.orgGroup ? 'error' : ''}
                      style={{ width: '100%' }}
                    />
                  )
                }
              />
            </FormItem>

            <FormItem label="טלפון חייל" error={errors.soldierPhone?.message}>
              <Controller
                name="soldierPhone"
                control={control}
                render={({ field }) => (
                  <Input {...field} placeholder="050-0000000" type="tel" />
                )}
              />
            </FormItem>
          </div>
        </div>

        {/* ── Commander details ─────────────────────────────────────── */}
        <div className="form-card">
          <h3 className="form-card__title">פרטי המפקד הממליץ</h3>
          <div className="form-card__grid">
            <FormItem label="שם המפקד" required error={errors.commanderName?.message}>
              <Controller
                name="commanderName"
                control={control}
                rules={{ required: 'שדה חובה', minLength: { value: 2, message: 'שם קצר מדי' } }}
                render={({ field }) => (
                  <Input {...field} placeholder='סא"ל ישראל ישראלי' status={errors.commanderName ? 'error' : ''} />
                )}
              />
            </FormItem>

            <FormItem label="טלפון מפקד" error={errors.commanderPhone?.message}>
              <Controller
                name="commanderPhone"
                control={control}
                render={({ field }) => (
                  <Input {...field} placeholder="050-0000000" type="tel" />
                )}
              />
            </FormItem>
          </div>
        </div>

        {/* ── Request specifics ─────────────────────────────────────── */}
        <div className="form-card">
          <h3 className="form-card__title">פרטי הבקשה</h3>
          <div className="form-card__grid">
            <FormItem label="רמת סיווג נדרשת" required error={errors.requiredClearanceLevel?.message}>
              <Controller
                name="requiredClearanceLevel"
                control={control}
                rules={{ required: 'שדה חובה' }}
                render={({ field }) => (
                  <Select
                    {...field}
                    placeholder="בחר רמה"
                    options={CLEARANCE_LEVELS.map((l) => ({ value: l, label: `רמה ${l}` }))}
                    status={errors.requiredClearanceLevel ? 'error' : ''}
                    style={{ width: '100%' }}
                  />
                )}
              />
            </FormItem>

            <FormItem label="דחיפות" required error={errors.urgency?.message}>
              <Controller
                name="urgency"
                control={control}
                rules={{ required: 'שדה חובה' }}
                render={({ field }) => (
                  <Select
                    {...field}
                    placeholder="בחר דחיפות"
                    options={URGENCIES.map((u) => ({ value: u, label: u }))}
                    status={errors.urgency ? 'error' : ''}
                    style={{ width: '100%' }}
                  />
                )}
              />
            </FormItem>

            <FormItem label="סוג בדיקה מבוקשת" required error={errors.requestedCheckType?.message}>
              <Controller
                name="requestedCheckType"
                control={control}
                rules={{ required: 'שדה חובה' }}
                render={({ field }) => (
                  <Select
                    {...field}
                    placeholder="בחר סוג בדיקה"
                    options={REQUESTED_CHECK_TYPES.map((t) => ({ value: t, label: t }))}
                    status={errors.requestedCheckType ? 'error' : ''}
                    style={{ width: '100%' }}
                  />
                )}
              />
            </FormItem>

            <FormItem label='תאריך גמר ביצוע (תג"ב)'>
              <Controller
                name="interviewDate"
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
            </FormItem>

            <FormItem label="העדפה מקום ראיון">
              <Controller
                name="interviewLocation"
                control={control}
                render={({ field }) => (
                  <Select
                    {...field}
                    placeholder="בחר מקום"
                    allowClear
                    options={INTERVIEW_LOCATIONS.map((l) => ({ value: l, label: l }))}
                    style={{ width: '100%' }}
                  />
                )}
              />
            </FormItem>
          </div>
        </div>

        {/* ── PDF upload ───────────────────────────────────────────── */}
        <div className="form-card">
          <h3 className="form-card__title">מסמכים</h3>
          <div className="ns-form-item">
            <label className="ns-form-item__label">
              מידע עלון לנבדק
              {isClient && <span className="ns-form-item__required" aria-hidden="true"> *</span>}
              <span style={{ fontSize: '11px', color: 'var(--ns-text-tertiary)', marginRight: 6 }}>(PDF בלבד)</span>
            </label>
            {pdfFileList.length > 0 && (
              <div style={{ marginBottom: 4 }}>
                <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--ns-text-primary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <FileOutlined /> {pdfFileList[0].name}
                </span>
              </div>
            )}
            <Upload
              fileList={pdfFileList}
              accept=".pdf"
              beforeUpload={(file: RcFile) => {
                setPdfFileList([{ uid: file.uid, name: file.name, status: 'done', originFileObj: file } as UploadFile]);
                return false;
              }}
              onRemove={() => setPdfFileList([])}
              maxCount={1}
              showUploadList={false}
            >
              <Button icon={<UploadOutlined />}>
                {pdfFileList.length > 0 ? 'החלף קובץ' : 'העלה קובץ PDF'}
              </Button>
            </Upload>
          </div>
        </div>

        {/* ── Submit error ──────────────────────────────────────────── */}
        {submitError && (
          <Alert
            type="error"
            message="שגיאה בשליחת הבקשה"
            description={submitError}
            showIcon
            closable
            onClose={() => setSubmitError(null)}
          />
        )}

        {/* ── Submit bar ────────────────────────────────────────────── */}
        <div className="new-request-page__submit-bar">
          <Button onClick={() => navigate('/requests')} size="large">
            ביטול
          </Button>
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            loading={isSubmitting || isPending}
            disabled={isSubmitting || isPending || !!duplicateRequest}
            icon={<FileAddOutlined />}
            className="new-request-page__submit-btn"
          >
            שלח בקשה
          </Button>
        </div>
      </form>

      {/* ── Bottom submit panel ───────────────────────────────────────── */}
      <Drawer
        open={panelOpen}
        onClose={() => navigate('/requests')}
        placement="bottom"
        height="auto"
        title={null}
        closable={false}
        className="submit-panel-drawer"
      >
        {submittedRequest && (
          <SubmitPanel
            request={submittedRequest}
            onClose={() => navigate('/requests')}
            onGoToList={() => navigate('/requests')}
          />
        )}
        {!submittedRequest && (
          <div className="submit-panel submit-panel--loading">
            <Spin size="large" />
            <span>שומר בקשה…</span>
          </div>
        )}
      </Drawer>
    </div>
  );
};

export default NewRequestPage;
