import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { formatShortTimestamp } from "./formatShortTimestamp";
import { insertTextAtSelection, maintenanceCursorOffset, maintenanceLabel, maintenanceTemplate } from "./textShortcuts";
import "./LocoTasks.css";

const overdueMaintenanceLabel = "Bakım Geçmiş";
const doNotStartLabel = "Marş Yapma";
const trackingLabel = "Takip:";
const trackingPattern = /^tak[iİ]p:$/i;
const overdueMaintenanceTemplate = `${overdueMaintenanceLabel} (KB km)`;
const overdueMaintenanceCursorOffset = `${overdueMaintenanceLabel} (KB`.length;
const overdueMaintenancePattern = /geçm[ıiİ]ş/i;
const maintenanceDetailsPattern = /^(\s*\()([^)]*)(\))/;
const maintenanceTypePattern = /^KB\s*[123]$/i;
const maintenanceValuePattern = /(\bKB\s*[123]\b|[+−-]?\d+(?:[., \u00a0]\d+)*\s*km\b)/gi;

function renderTaskDescription(description) {
  const parts = description.split(/(bak[ıiİ]m (?:yaklaş[ıiİ]yor|geçm[ıiİ]ş)|tak[iİ]p:)/gi);

  return parts.map((part, index) => {
    if (index % 2) {
      const className = trackingPattern.test(part)
        ? "loco-task-tracking-label takip-animation"
        : "loco-task-maintenance-label";
      return (
        <span className={className} key={index}>
          {part}
        </span>
      );
    }

    const details = index > 0 && !trackingPattern.test(parts[index - 1]) && part.match(maintenanceDetailsPattern);
    if (!details) return part;

    const [, opening, values, closing] = details;
    const overdue = overdueMaintenancePattern.test(parts[index - 1]);
    return (
      <span key={index}>
        {opening}
        {values.split(maintenanceValuePattern).map((value, valueIndex) => {
          if (valueIndex % 2 === 0) return value;
          const color = maintenanceTypePattern.test(value) ? "type" : overdue ? "overdue" : "remaining";
          return <span className="loco-task-maintenance-value" data-kind={color} key={valueIndex}>{value}</span>;
        })}
        {closing}
        {part.slice(details[0].length)}
      </span>
    );
  });
}

export function AddTaskButton({ loco, onOpen }) {
  return (
    <button
      type="button"
      className="loco-task-add"
      aria-label={`${loco.name} için görev ekle`}
      title="Görev ekle"
      aria-haspopup="dialog"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(loco);
      }}
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m3 6 2 2 4-4M12 6h9M3 12l2 2 4-4M12 12h9M3 18l2 2 4-4M12 18h9" />
      </svg>
    </button>
  );
}

export function TaskList({ loco, onEdit, headingId }) {
  const tasks = loco.locomotive_tasks;
  if (!tasks?.length) return null;

  return (
    <div className="loco-task-section">
      {!headingId && <p className="loco-task-heading">Yapılacaklar/Notlar:</p>}
      <ul
        className="loco-task-list"
        aria-labelledby={headingId}
        aria-label={headingId ? undefined : "Yapılacaklar/Notlar"}
      >
        {tasks.map((task) => (
          <li key={task.id}>
            <button
              type="button"
              className="loco-task-description"
              title="Görevi düzenle"
              onClick={() => onEdit(loco, task)}
            >
              {renderTaskDescription(task.description)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function useModalDialog() {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return dialogRef;
}

export function TaskDialog({ loco, task, onClose, onSaved }) {
  const dialogRef = useModalDialog();
  const descriptionRef = useRef(null);
  const [description, setDescription] = useState(task?.description ?? "");
  const [removalAction, setRemovalAction] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const trimmedDescription = description.trim();
  const canSave = trimmedDescription && trimmedDescription !== task?.description;

  function insertTaskShortcut(template, cursorOffset) {
    const textarea = descriptionRef.current;
    const { value, cursor } = insertTextAtSelection(
      description, textarea, template, cursorOffset
    );
    if (value.length > 350) {
      setError("Görev en fazla 350 karakter olabilir.");
      return;
    }
    setDescription(value);
    setError("");
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  async function saveTask(event) {
    event.preventDefault();
    if (saving || !canSave) return;

    setSaving(true);
    setError("");
    try {
      const tasks = supabase.from("locomotive_tasks");
      const { data, error } = await (task
        ? tasks.update({ description: trimmedDescription })
          .eq("id", task.id)
          .eq("locomotive_id", loco.id)
          .eq("description", task.description)
          .select("id")
          .maybeSingle()
        : tasks.insert({ locomotive_id: loco.id, description: trimmedDescription }));

      if (error) {
        setError("Görev kaydedilemedi. Tekrar deneyin.");
        return;
      }
      await onSaved();
      if (task && !data) {
        setError("Görev değişmiş veya kaldırılmış. Güncel hâlini görmek için pencereyi kapatın.");
        return;
      }
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      className="loco-task-dialog loco-task-editor"
      ref={dialogRef}
      aria-labelledby="loco-task-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <form onSubmit={saveTask}>
        <div className="loco-task-editor-title">
          <h2 id="loco-task-dialog-title">{loco.name} · {task ? "Görevi düzenle" : "Görev ekle"}</h2>
          {task && (
            <button
              type="button"
              className="loco-card-icon loco-dialog-close"
              aria-label="Görevi kaydetmeden kapat"
              title="Vazgeç"
              disabled={saving}
              onClick={onClose}
            >
              <span aria-hidden="true">×</span>
            </button>
          )}
        </div>
        {task?.created_at && (
          <p className="loco-task-editor-created-at">
            Eklenme tarihi:{" "}
            <time dateTime={task.created_at}>{formatShortTimestamp(task.created_at)}</time>
          </p>
        )}
        {task && (
          <div className="loco-task-editor-header-actions">
            <button type="button" disabled={saving} onClick={() => setRemovalAction("archive")}>
              Tarihçeye Kaydet
            </button>
          </div>
        )}
        <label htmlFor="loco-task-description">Görev</label>
        <textarea
          id="loco-task-description"
          ref={descriptionRef}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            setError("");
          }}
          maxLength={350}
          rows={4}
          required
          disabled={saving}
          autoFocus
        />
        <div className="loco-task-shortcuts">
          <button
            type="button"
            className="loco-task-shortcut"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insertTaskShortcut(maintenanceTemplate, maintenanceCursorOffset)}
            disabled={saving}
          >
            {maintenanceLabel}
          </button>
          <button
            type="button"
            className="loco-task-shortcut"
            data-overdue="true"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insertTaskShortcut(overdueMaintenanceTemplate, overdueMaintenanceCursorOffset)}
            disabled={saving}
          >
            {overdueMaintenanceLabel}
          </button>
          <button
            type="button"
            className="loco-task-shortcut"
            data-kind="do-not-start"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insertTaskShortcut(doNotStartLabel)}
            disabled={saving}
          >
            {doNotStartLabel}
          </button>
          <button
            type="button"
            className="loco-task-shortcut"
            data-kind="tracking"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insertTaskShortcut(trackingLabel)}
            disabled={saving}
          >
            {trackingLabel}
          </button>
        </div>
        {error && <p className="loco-task-error" role="alert">{error}</p>}
        <div className="loco-task-dialog-actions">
          {task && (
            <button
              type="button"
              className="loco-task-remove-confirm loco-task-editor-delete"
              disabled={saving}
              onClick={() => setRemovalAction("remove")}
            >
              Görevi Sil
            </button>
          )}
          <button type="button" onClick={onClose} disabled={saving}>Vazgeç</button>
          <button type="submit" disabled={saving || !canSave}>
            {saving ? "Kaydediliyor…" : task ? "Kaydet" : "Ekle"}
          </button>
        </div>
      </form>
      {removalAction && (
        <RemoveTaskDialog
          task={task}
          saveToHistory={removalAction === "archive"}
          onCancel={() => setRemovalAction(null)}
          onRemoved={async () => {
            await onSaved();
            onClose();
          }}
        />
      )}
    </dialog>
  );
}

function RemoveTaskDialog({ task, saveToHistory, onCancel, onRemoved }) {
  const dialogRef = useModalDialog();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function removeTask() {
    if (saving) return;
    setSaving(true);
    setError("");

    try {
      const { data, error } = await supabase.rpc("remove_locomotive_task", {
        p_task_id: task.id,
        p_save_to_history: saveToHistory,
      });

      if (error) {
        setError(saveToHistory
          ? "Görev tarihçeye kaydedilemedi. Tekrar deneyin."
          : "Görev kaldırılamadı. Tekrar deneyin.");
        return;
      }

      if (!data) {
        setError("Görev artık listede yok.");
        return;
      }
      await onRemoved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      className="loco-task-dialog"
      ref={dialogRef}
      aria-labelledby="loco-task-remove-title"
      aria-describedby="loco-task-remove-description"
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!saving) onCancel();
      }}
    >
      <h2 id="loco-task-remove-title">{saveToHistory ? "Görevi tarihçeye taşı" : "Görevi sil"}</h2>
      <p id="loco-task-remove-description" className="loco-task-remove-description">{task.description}</p>
      {error && <p className="loco-task-error" role="alert">{error}</p>}
      <div className="loco-task-dialog-actions">
        <button type="button" onClick={onCancel} disabled={saving} autoFocus>Vazgeç</button>
        <button
          type="button"
          className={saveToHistory ? "loco-task-archive-confirm" : "loco-task-remove-confirm"}
          disabled={saving}
          onClick={removeTask}
        >
          {saveToHistory ? "Tarihçeye Kaydet" : "Sil"}
        </button>
      </div>
    </dialog>
  );
}
