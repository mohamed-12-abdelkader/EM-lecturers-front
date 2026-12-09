/** شريط عودة بسيط لشاشات الامتحان/الواجب قبل الجلسة أو حالات الحالة */
import { Box, Button, Flex, Text, useColorModeValue } from "@chakra-ui/react";
import { MdArrowForward } from "react-icons/md";

export default function StudentExamBackBar({ onBack, title, right }) {
  const barBg = useColorModeValue("white", "gray.900");
  const border = useColorModeValue("gray.200", "gray.700");
  const titleColor = useColorModeValue("gray.800", "gray.100");
  const muted = useColorModeValue("gray.500", "gray.400");
  const hoverBg = useColorModeValue("gray.100", "whiteAlpha.100");

  return (
    <Box
      as="header"
      position="sticky"
      top={0}
      zIndex={20}
      bg={barBg}
      borderBottomWidth="1px"
      borderColor={border}
      pt={0}
      px={{ base: 3, md: 4 }}
      py={2}
    >
      <Flex align="center" gap={2} maxW="4xl" mx="auto">
        <Button
          size="sm"
          variant="ghost"
          borderRadius="lg"
          fontWeight="800"
          color={titleColor}
          leftIcon={<MdArrowForward />}
          onClick={onBack}
          px={2}
          h="36px"
          _hover={{ bg: hoverBg }}
        >
          عودة
        </Button>
        {title ? (
          <Text flex={1} minW={0} noOfLines={1} fontWeight="700" fontSize="sm" color={muted} textAlign="right">
            {title}
          </Text>
        ) : (
          <Box flex={1} />
        )}
        {right || null}
      </Flex>
    </Box>
  );
}
