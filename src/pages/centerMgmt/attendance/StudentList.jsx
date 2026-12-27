import { memo } from "react";
import { Box, Text, useColorModeValue } from "@chakra-ui/react";
import { ATTENDANCE_LABELS } from "../centerMgmtUtils";
import { UNRECORDED } from "./sessionModel";

const STATUSES = [
  { key: "present", short: "ح" },
  { key: "late", short: "ت" },
  { key: "absent", short: "غ" },
  { key: "excused", short: "ع" },
];

const timeOf = (value) =>
  value
    ? new Date(value).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })
    : "";

/** عناصر HTML عادية: قائمة 300 طالب بمكوّنات Chakra كانت تتأخر مع كل ضغطة. */
const StudentRow = memo(function StudentRow({
  id,
  index,
  name,
  code,
  status,
  dirty,
  checkedInAt,
  onChange,
}) {
  const label = status === UNRECORDED ? "لم يُسجَّل" : ATTENDANCE_LABELS[status]?.label;
  const time = !dirty && (status === "present" || status === "late") ? timeOf(checkedInAt) : "";
  return (
    <li className="att-row" data-status={status} data-dirty={dirty || undefined} data-student={id}>
      <span className="att-index">{index}</span>
      <div className="att-who">
        <span className="att-name">{name}</span>
        <span className="att-meta">
          <bdi>{code}</bdi>
          <span className="att-state">
            {label}
            {time ? ` ${time}` : ""}
            {dirty ? " (غير محفوظ)" : ""}
          </span>
        </span>
      </div>
      <div className="att-picker" role="group" aria-label={`حالة ${name}`}>
        {STATUSES.map(({ key, short }) => (
          <button
            key={key}
            type="button"
            data-key={key}
            aria-pressed={status === key}
            aria-label={ATTENDANCE_LABELS[key].label}
            onClick={() => onChange(id, key)}
          >
            <span className="att-long">{ATTENDANCE_LABELS[key].label}</span>
            <span className="att-short" aria-hidden>
              {short}
            </span>
          </button>
        ))}
      </div>
    </li>
  );
});

export default function StudentList({ title, items, onChange }) {
  const border = useColorModeValue("gray.200", "gray.700");
  const muted = useColorModeValue("gray.600", "gray.400");
  const idle = useColorModeValue("gray.100", "whiteAlpha.200");
  const idleHover = useColorModeValue("gray.200", "whiteAlpha.300");
  const dirtyBg = useColorModeValue("orange.50", "rgba(221,107,32,.16)");

  if (!items.length) return null;
  return (
    <Box>
      {title ? (
        <Text fontWeight="black" fontSize="sm" mb={2}>
          {title}
        </Text>
      ) : null}
      <Box
        as="ul"
        listStyleType="none"
        m={0}
        p={0}
        borderWidth="1px"
        borderColor={border}
        borderRadius="xl"
        overflow="hidden"
        sx={{
          ".att-row": {
            display: "flex",
            alignItems: "center",
            gap: { base: "10px", md: "16px" },
            minHeight: "60px",
            paddingInline: { base: "12px", md: "16px" },
            paddingBlock: "8px",
            contentVisibility: "auto",
            containIntrinsicSize: "auto 60px",
          },
          ".att-row + .att-row": { borderTopWidth: "1px", borderColor: border },
          ".att-row[data-dirty]": { background: dirtyBg },
          ".att-index": {
            width: "28px",
            flexShrink: 0,
            fontSize: "12px",
            color: muted,
            display: { base: "none", sm: "block" },
          },
          ".att-who": { flex: 1, minWidth: 0 },
          ".att-name": {
            display: "block",
            fontWeight: 700,
            fontSize: { base: "14px", md: "15px" },
            lineHeight: 1.45,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          },
          ".att-meta": { display: "flex", flexWrap: "wrap", columnGap: "8px", fontSize: "12px", color: muted },
          ".att-row[data-status=present] .att-state": { color: "green.500" },
          ".att-row[data-status=late] .att-state": { color: "orange.500" },
          ".att-row[data-status=absent] .att-state": { color: "red.500" },
          ".att-row[data-status=excused] .att-state": { color: "purple.500" },
          ".att-picker": { display: "flex", gap: "4px", flexShrink: 0 },
          ".att-picker button": {
            minWidth: { base: "38px", md: "64px" },
            height: { base: "42px", md: "38px" },
            borderRadius: "10px",
            background: idle,
            color: muted,
            fontWeight: 700,
            fontSize: "13px",
            touchAction: "manipulation",
          },
          ".att-picker button:hover": { background: idleHover },
          ".att-picker button:focus-visible": { outline: "2px solid #3182CE", outlineOffset: "2px" },
          ".att-picker button[aria-pressed=true]": { color: "white" },
          ".att-picker button[data-key=present][aria-pressed=true]": { background: "green.600" },
          ".att-picker button[data-key=late][aria-pressed=true]": { background: "orange.600" },
          ".att-picker button[data-key=absent][aria-pressed=true]": { background: "red.600" },
          ".att-picker button[data-key=excused][aria-pressed=true]": { background: "purple.600" },
          ".att-long": { display: { base: "none", md: "inline" } },
          ".att-short": { display: { base: "inline", md: "none" } },
        }}
      >
        {items.map((item, i) => (
          <StudentRow
            key={item.id}
            id={item.id}
            index={i + 1}
            name={item.name}
            code={item.code}
            status={item.status}
            dirty={item.dirty}
            checkedInAt={item.checkedInAt}
            onChange={onChange}
          />
        ))}
      </Box>
    </Box>
  );
}
