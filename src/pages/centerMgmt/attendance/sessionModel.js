import { field, searchKey, studentCode, studentName } from "../centerMgmtUtils";

export const UNRECORDED = "unrecorded";
export const isAttended = (status) => status === "present" || status === "late";

const dateOnly = (value) => String(value || "").slice(0, 10);

/**
 * حالة الحصة كلها في مكان واحد:
 *  recorded = المسجّل على السيرفر (أو الجاري إرساله من المسح)
 *  edit     = تعديل يدوي لم يُحفظ بعد
 *  status   = المعروض، و"unrecorded" لو لم يُسجَّل شيء (وليس "غائب")
 */
export function buildSession({ students, rows, pending, edits, date }) {
  const rowByStudent = new Map(rows.map((r) => [Number(r.student_id), r]));
  const rosterIds = new Set(students.map((s) => Number(s.id)));

  const toItem = (student, guest) => {
    const id = Number(student.id);
    const row = rowByStudent.get(id);
    const waiting = pending.get(id);
    const recorded = waiting?.status || row?.status || null;
    const edit = edits[id] && edits[id] !== recorded ? edits[id] : null;
    const name = studentName(student);
    const code = studentCode(student);
    return {
      id,
      name,
      code,
      guest,
      recorded,
      status: edit || recorded || UNRECORDED,
      dirty: Boolean(edit),
      checkedInAt: waiting?.at || row?.checked_in_at || null,
      // طالب انضم للمجموعة بعد تاريخ الحصة لا يُحسب غائباً فيها
      joinedLater: dateOnly(student.enrolled_at) > date,
      search: `${searchKey(name)} ${searchKey(code)} ${searchKey(field(student, "phone"))}`,
    };
  };

  const roster = students.map((s) => toItem(s, false));
  const guestStudents = new Map();
  rows.forEach((r) => {
    const id = Number(r.student_id);
    if (!rosterIds.has(id)) {
      guestStudents.set(id, { id, full_name: r.student_name, student_code: r.student_code });
    }
  });
  const guests = [...guestStudents.values()].map((s) => toItem(s, true));

  const counts = { present: 0, late: 0, absent: 0, excused: 0, [UNRECORDED]: 0 };
  roster.forEach((item) => {
    counts[item.status] = (counts[item.status] || 0) + 1;
  });

  const all = [...roster, ...guests];
  const dirty = all.filter((item) => item.dirty);
  const started = all.some((item) => item.recorded) || dirty.length > 0;
  const missing = roster.filter((item) => item.status === UNRECORDED && !item.joinedLater);
  const expected = roster.length - counts.excused;

  return {
    roster,
    guests,
    counts,
    dirty,
    started,
    missing,
    attended: roster.filter((item) => isAttended(item.recorded)).length,
    rate:
      started && expected > 0
        ? Math.round(((counts.present + counts.late) / expected) * 100)
        : null,
  };
}

export function filterItems(items, { search, status }) {
  const q = searchKey(search);
  return items.filter(
    (item) =>
      (status === "all" || (status === "dirty" ? item.dirty : item.status === status)) &&
      (!q || item.search.includes(q)),
  );
}
