import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";
import { insertTextAtSelection, maintenanceCursorOffset, maintenanceLabel, maintenanceTemplate } from "./textShortcuts";
import "./LocoTasks.css";

const taskStatuses = [
  { value: "pending", label: "Beklemede" },
  { value: "in_progress", label: "Yapılıyor" },
  { value: "done", label: "Bitti" },
];

const overdueMaintenanceLabel = "Bakım Geçmiş";
const overdueMaintenanceTemplate = `${overdueMaintenanceLabel} (KB km)`;
const overdueMaintenanceCursorOffset = `${overdueMaintenanceLabel} (KB`.length;
const overdueMaintenancePattern = /geçm[ıiİ]ş/i;
const maintenanceDetailsPattern = /^(\s*\()([^)]*)(\))/;
const maintenanceTypePattern = /^KB\s*[123]$/i;
const maintenanceValuePattern = /(\bKB\s*[123]\b|[+−-]?\d+(?:[., \u00a0]\d+)*\s*km\b)/gi;

function renderTaskDescription(description) {
  const parts = description.split(/(bak[ıiİ]m (?:yaklaş[ıiİ]yor|geçm[ıiİ]ş))/gi);

  return parts.map((part, index) => {
    if (index % 2) {
      return (
        <span className="loco-task-maintenance-label" key={index}>
          {part}
        </span>
      );
    }

    const details = index > 0 && part.match(maintenanceDetailsPattern);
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
      onClick={(event) => {
        event.stopPropagation();
        onOpen(loco);
      }}
    >
      +
    </button>
  );
}

function TaskRow({ task, onChange, onEdit, onRemove }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const index = taskStatuses.findIndex(({ value }) => value === task.status);
  const next = taskStatuses[(index + 1) % taskStatuses.length];

  async function changeStatus() {
    setSaving(true);
    setError("");
    try {
      const { data, error } = await supabase
        .from("locomotive_tasks")
        .update({ status: next.value })
        .eq("id", task.id)
        .eq("status", task.status)
        .select("id")
        .maybeSingle();

      if (error) {
        setError("Görev durumu kaydedilemedi.");
        return;
      }
      await onChange();
      if (!data) setError("Görev değişmiş. Durumu kontrol edip tekrar deneyin.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <li>
      <div className="loco-task-row">
        <span>{renderTaskDescription(task.description)}</span>
        <button
          type="button"
          className="loco-task-status"
          data-status={task.status}
          aria-label={`${task.description}, ${taskStatuses[index].label}. ${next.label} olarak işaretle`}
          disabled={saving}
          onClick={changeStatus}
        >
          {taskStatuses[index].label}
        </button>
        <button
          type="button"
          className="loco-task-edit"
          aria-label={`${task.description} görevini düzenle`}
          title="Görevi düzenle"
          onClick={() => onEdit(task)}
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m14 6 4 4M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z" />
          </svg>
        </button>
        <button
          type="button"
          className="loco-task-remove"
          aria-label={`${task.description} görevini kaldır`}
          title="Görevi kaldır"
          onClick={() => onRemove(task)}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {error && <p className="loco-task-error" role="alert">{error}</p>}
    </li>
  );
}

export function TaskList({ loco, onChange, onEdit, onRemove }) {
  const tasks = loco.locomotive_tasks;
  if (!tasks?.length) return null;

  return (
    <div className="loco-task-section">
      <p className="loco-task-heading">Yapılacaklar/Notlar:</p>
      <ul className="loco-task-list" aria-label="Yapılacaklar/Notlar">
        {tasks.map((task) => (
          <TaskRow
            key={task.id}
            task={task}
            onChange={onChange}
            onEdit={(task) => onEdit(loco, task)}
            onRemove={onRemove}
          />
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const trimmedDescription = description.trim();
  const canSave = trimmedDescription && trimmedDescription !== task?.description;

  function insertMaintenanceTask(template, cursorOffset) {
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
      className="loco-task-dialog"
      ref={dialogRef}
      aria-labelledby="loco-task-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
    >
      <form onSubmit={saveTask}>
        <h2 id="loco-task-dialog-title">{loco.name} · {task ? "Görevi düzenle" : "Görev ekle"}</h2>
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
          rows={3}
          required
          disabled={saving}
          autoFocus
        />
        <div className="loco-task-maintenance-shortcuts">
          <button
            type="button"
            className="loco-task-maintenance-shortcut"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insertMaintenanceTask(maintenanceTemplate, maintenanceCursorOffset)}
            disabled={saving}
          >
            {maintenanceLabel}
          </button>
          <button
            type="button"
            className="loco-task-maintenance-shortcut"
            data-overdue="true"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => insertMaintenanceTask(overdueMaintenanceTemplate, overdueMaintenanceCursorOffset)}
            disabled={saving}
          >
            {overdueMaintenanceLabel}
          </button>
        </div>
        {error && <p className="loco-task-error" role="alert">{error}</p>}
        <div className="loco-task-dialog-actions">
          <button type="button" onClick={onClose} disabled={saving}>Vazgeç</button>
          <button type="submit" disabled={saving || !canSave}>
            {saving ? "Kaydediliyor…" : task ? "Kaydet" : "Ekle"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function RemoveTaskDialog({ task, onClose, onRemoved }) {
  const dialogRef = useModalDialog();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function removeTask(saveToHistory) {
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

      await onRemoved();
      if (!data) {
        setError("Görev artık listede yok.");
        return;
      }
      onClose();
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
        if (!saving) onClose();
      }}
    >
      <h2 id="loco-task-remove-title">Görevi kaldır</h2>
      <p id="loco-task-remove-description" className="loco-task-remove-description">{task.description}</p>
      {error && <p className="loco-task-error" role="alert">{error}</p>}
      <div className="loco-task-dialog-actions">
        <button type="button" onClick={onClose} disabled={saving} autoFocus>Vazgeç</button>
        <button type="button" className="loco-task-remove-confirm" disabled={saving} onClick={() => removeTask(false)}>
          Kaldır
        </button>
        <button type="button" className="loco-task-archive-confirm" disabled={saving} onClick={() => removeTask(true)}>
          Tarihçeye Kaydet
        </button>
      </div>
    </dialog>
  );
}
