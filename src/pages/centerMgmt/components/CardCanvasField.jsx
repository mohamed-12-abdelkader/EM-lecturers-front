import { Box, Button, HStack, Icon, Text } from "@chakra-ui/react";
import { FaEye, FaEyeSlash, FaTrash } from "react-icons/fa";
import { FIELD_TYPES } from "../utils/cardDesignDefaults";

const HANDLES = [
  { key: "nw", cursor: "nwse-resize", left: 0, top: 0, ox: -1, oy: -1 },
  { key: "n", cursor: "ns-resize", left: 0.5, top: 0, ox: 0, oy: -1 },
  { key: "ne", cursor: "nesw-resize", left: 1, top: 0, ox: 1, oy: -1 },
  { key: "e", cursor: "ew-resize", left: 1, top: 0.5, ox: 1, oy: 0 },
  { key: "se", cursor: "nwse-resize", left: 1, top: 1, ox: 1, oy: 1 },
  { key: "s", cursor: "ns-resize", left: 0.5, top: 1, ox: 0, oy: 1 },
  { key: "sw", cursor: "nesw-resize", left: 0, top: 1, ox: -1, oy: 1 },
  { key: "w", cursor: "ew-resize", left: 0, top: 0.5, ox: -1, oy: 0 },
];

/**
 * طبقة تفاعل شفافة فوق معاينة التصدير الحقيقية —
 * عشان مكان/حجم العنصر في المحرر = نفس التصدير تماماً.
 */
export default function CardCanvasField({
  field,
  selected,
  onSelect,
  onMoveStart,
  onResizeStart,
  onDelete,
  onToggleEnabled,
}) {
  const enabled = field.enabled !== false;
  const label = FIELD_TYPES.find((t) => t.type === field.type)?.label || field.type;

  return (
    <Box
      position="absolute"
      left={`${field.x}%`}
      top={`${field.y}%`}
      w={`${field.w}%`}
      h={`${field.h}%`}
      zIndex={selected ? 20 : enabled ? 10 : 5}
      opacity={enabled ? 1 : 0.4}
      borderWidth="2px"
      borderStyle={selected ? "solid" : "dashed"}
      borderColor={selected ? "orange.400" : enabled ? "blue.300" : "gray.400"}
      bg={selected ? "blackAlpha.100" : "transparent"}
      boxShadow={selected ? "0 0 0 2px rgba(237,137,54,0.35)" : "none"}
      cursor={enabled ? "move" : "pointer"}
      userSelect="none"
      overflow="visible"
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect?.(field.id);
        if (!enabled) return;
        if (e.target?.dataset?.handle || e.target?.dataset?.action) return;
        onMoveStart?.(e, field);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(field.id);
      }}
    >
      <Box
        position="absolute"
        top="-18px"
        right="0"
        bg={selected ? "orange.500" : "blue.500"}
        color="white"
        fontSize="10px"
        fontWeight="800"
        px={1.5}
        py={0.5}
        borderRadius="md"
        whiteSpace="nowrap"
        pointerEvents="none"
      >
        {label}
        {!enabled ? " · مخفي" : ""}
      </Box>

      {selected ? (
        <HStack
          position="absolute"
          top="-42px"
          left="0"
          spacing={1}
          bg="white"
          borderWidth="1px"
          borderColor="orange.300"
          borderRadius="lg"
          px={1}
          py={0.5}
          boxShadow="md"
          zIndex={30}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <Button
            size="xs"
            variant="ghost"
            data-action="toggle"
            leftIcon={<Icon as={enabled ? FaEyeSlash : FaEye} />}
            onClick={() => onToggleEnabled?.(field.id)}
          >
            {enabled ? "إخفاء" : "إظهار"}
          </Button>
          <Button
            size="xs"
            variant="ghost"
            colorScheme="red"
            data-action="delete"
            leftIcon={<Icon as={FaTrash} />}
            onClick={() => onDelete?.(field.id)}
          >
            حذف
          </Button>
        </HStack>
      ) : null}

      {selected && enabled
        ? HANDLES.map((h) => (
            <Box
              key={h.key}
              data-handle={h.key}
              position="absolute"
              left={`${h.left * 100}%`}
              top={`${h.top * 100}%`}
              w="10px"
              h="10px"
              ml="-5px"
              mt="-5px"
              bg="white"
              borderWidth="2px"
              borderColor="orange.400"
              borderRadius="sm"
              cursor={h.cursor}
              zIndex={40}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onResizeStart?.(e, field, h);
              }}
            />
          ))
        : null}

      {!enabled ? (
        <Text
          position="absolute"
          inset={0}
          display="flex"
          alignItems="center"
          justifyContent="center"
          fontSize="10px"
          fontWeight="800"
          color="gray.500"
          pointerEvents="none"
        >
          مخفي
        </Text>
      ) : null}
    </Box>
  );
}
