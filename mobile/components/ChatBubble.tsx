import { useRouter } from "expo-router"; // ✅ 수정
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native"; // ✅ 수정
import { useAssoAI } from "@/context/AssoAIProvider"; // ✅ 수정
import { colors, radius } from "@/constants/theme";
import type { ChatMessage } from "@/types";

type ChatBubbleProps = {
  message: ChatMessage;
};

export function ChatBubble({ message }: ChatBubbleProps) {
  const isUser = message.role === "user";
  const router = useRouter(); // ✅ 수정
  const { files } = useAssoAI(); // ✅ 수정
  const openSourceFile = (sourceName: string) => { // ✅ 수정
    const normalizedSource = normalizeSourceName(sourceName); // ✅ 수정
    if (normalizedSource === "예산 원장") { router.push("/budget"); return; } // ✅ 수정
    if (normalizedSource === "달력 등록 일정") { router.push("/calendar"); return; } // ✅ 수정
    const matchedFile = files.find((file) => { // ✅ 수정
      const normalizedFileName = normalizeSourceName(file.name); // ✅ 수정
      return normalizedFileName === normalizedSource || normalizedFileName.includes(normalizedSource) || normalizedSource.includes(normalizedFileName); // ✅ 수정
    }); // ✅ 수정
    if (!matchedFile) { // ✅ 수정
      Alert.alert("문서 찾기 실패", `"${cleanMarkdown(sourceName)}" 파일을 인박스에서 찾지 못했습니다.`); // ✅ 수정
      return; // ✅ 수정
    } // ✅ 수정
    router.push(`/inbox/${matchedFile.id}`); // ✅ 수정
  }; // ✅ 수정

  return (
    <View style={[styles.row, isUser ? styles.userRow : styles.aiRow]}>
      {!isUser ? (
        <View style={styles.aiAvatar}>
          <Text style={styles.aiAvatarText}>A</Text>
        </View>
      ) : null}
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
        {isUser ? ( // ✅ 수정
          <Text selectable style={[styles.text, styles.userText]}>{message.text}</Text> // ✅ 수정
        ) : ( // ✅ 수정
          <StructuredAiContent text={message.text} onOpenSource={openSourceFile} /> // ✅ 수정
        )} 
        {!isUser && message.sources?.length ? (
          <View style={styles.sources}>
            {message.sources.map((source) => (
              <Pressable key={source} style={({ pressed }) => [styles.sourcePill, pressed && styles.pressed]} onPress={() => openSourceFile(source)}> 
                <Text style={styles.sourceText} numberOfLines={1}>{source}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

type ParsedBlock = // ✅ 수정
  | { type: "text"; text: string } // ✅ 수정
  | { type: "heading"; text: string } // ✅ 수정
  | { type: "divider" } // ✅ 수정
  | { type: "bullets"; items: string[] } // ✅ 수정
  | { type: "table"; headers: string[]; rows: string[][] } // ✅ 수정
  | { type: "steps"; items: string[] } // ✅ 수정
  | { type: "sources"; items: string[] }; // ✅ 수정

function StructuredAiContent({ text, onOpenSource }: { text: string; onOpenSource: (sourceName: string) => void }) { // ✅ 수정
  const blocks = parseAssistantBlocks(text); // ✅ 수정
  return ( // ✅ 수정
    <View style={styles.structuredWrap}> 
      {blocks.map((block, index) => { // ✅ 수정
        if (block.type === "heading") return <Text key={`heading-${index}`} selectable style={styles.sectionHeading}>{cleanMarkdown(block.text)}</Text>; // ✅ 수정
        if (block.type === "divider") return <View key={`divider-${index}`} style={styles.answerDivider} />; // ✅ 수정
        if (block.type === "bullets") return <View key={`bullets-${index}`} style={styles.stepsWrap}>{block.items.map((item, itemIndex) => <View key={itemIndex} style={styles.stepRow}><Text style={styles.bulletDot}>•</Text><Text selectable style={styles.bulletText}><InlineAiText text={item} /></Text></View>)}</View>; // ✅ 수정
        if (block.type === "table") return <AnswerTable key={`table-${index}`} headers={block.headers} rows={block.rows} />; // ✅ 수정
        if (block.type === "steps") return <AnswerSteps key={`steps-${index}`} items={block.items} />; // ✅ 수정
        if (block.type === "sources") return <AnswerSources key={`sources-${index}`} items={block.items} onOpenSource={onOpenSource} />; // ✅ 수정
        return <Text key={`text-${index}`} selectable style={[styles.text, styles.aiText]}><InlineAiText text={block.text} /></Text>; // ✅ 수정
      })} 
    </View>
  ); // ✅ 수정
} // ✅ 수정

function InlineAiText({ text }: { text: string }) { // ✅ 수정
  return <>{text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => { // ✅ 수정
    if (part.startsWith("**") && part.endsWith("**")) return <Text key={index} style={styles.inlineStrong}>{part.slice(2, -2)}</Text>; // ✅ 수정
    if (part.startsWith("`") && part.endsWith("`")) return <Text key={index} style={styles.inlineCode}>{part.slice(1, -1)}</Text>; // ✅ 수정
    return part; // ✅ 수정
  })}</>; // ✅ 수정
} // ✅ 수정

function AnswerTable({ headers, rows }: { headers: string[]; rows: string[][] }) { // ✅ 수정
  return ( // ✅ 수정
    <ScrollView horizontal showsHorizontalScrollIndicator style={styles.tableScroll}> 
      <View style={styles.table}> 
        <View style={styles.tableRow}> 
          {headers.map((header, index) => ( // ✅ 수정
            <Text key={`${header}-${index}`} style={[styles.tableCell, /금액|수입|지출|잔액|합계|비중/.test(header) ? styles.numberCell : /내역|내용|항목|문서/.test(header) ? styles.descriptionCell : null, styles.tableHeaderCell]} numberOfLines={2}>{cleanMarkdown(header)}</Text> // ✅ 수정
          ))} 
        </View>
        {rows.map((row, rowIndex) => ( // ✅ 수정
          <View key={`row-${rowIndex}`} style={[styles.tableRow, rowIndex % 2 === 1 && styles.alternateRow]}> 
            {headers.map((_, cellIndex) => ( // ✅ 수정
              <Text key={`cell-${rowIndex}-${cellIndex}`} selectable style={[styles.tableCell, /금액|수입|지출|잔액|합계|비중/.test(headers[cellIndex]) ? styles.numberCell : /내역|내용|항목|문서/.test(headers[cellIndex]) ? styles.descriptionCell : null]}>{cleanMarkdown(row[cellIndex] || "")}</Text> // ✅ 수정
            ))} 
          </View>
        ))} 
      </View>
    </ScrollView>
  ); // ✅ 수정
} // ✅ 수정

function AnswerSteps({ items }: { items: string[] }) { // ✅ 수정
  return ( // ✅ 수정
    <View style={styles.stepsWrap}> 
      {items.map((item, index) => ( // ✅ 수정
        <View key={`${item}-${index}`} style={styles.stepRow}> 
          <View style={styles.stepBadge}><Text style={styles.stepBadgeText}>{index + 1}</Text></View>
          <Text selectable style={styles.stepText}><InlineAiText text={item} /></Text>{/* ✅ 수정 */}
        </View>
      ))} 
    </View>
  ); // ✅ 수정
} // ✅ 수정

function AnswerSources({ items, onOpenSource }: { items: string[]; onOpenSource: (sourceName: string) => void }) { // ✅ 수정
  return ( // ✅ 수정
    <View style={styles.sourcesCard}> 
      <Text style={styles.sourcesTitle}>출처</Text>
      {items.map((item, index) => ( // ✅ 수정
        <Pressable key={`${item}-${index}`} style={({ pressed }) => [styles.sourceLine, pressed && styles.pressed]} onPress={() => onOpenSource(item)}> 
          <Text style={styles.sourceDot}>·</Text>
          <Text style={styles.sourceLineText} numberOfLines={2}>{cleanMarkdown(item)}</Text>
        </Pressable>
      ))} 
    </View>
  ); // ✅ 수정
} // ✅ 수정

function parseAssistantBlocks(text: string): ParsedBlock[] { // ✅ 수정
  const lines = text.split(/\r?\n/); // ✅ 수정
  const blocks: ParsedBlock[] = []; // ✅ 수정
  const textBuffer: string[] = []; // ✅ 수정
  const flushText = () => { // ✅ 수정
    const nextText = textBuffer.join("\n").trim(); // ✅ 수정
    if (nextText) blocks.push({ type: "text", text: nextText }); // ✅ 수정
    textBuffer.length = 0; // ✅ 수정
  }; // ✅ 수정

  for (let index = 0; index < lines.length; index += 1) { // ✅ 수정
    const line = lines[index].trim(); // ✅ 수정
    if (!line) { flushText(); continue; } // ✅ 수정
    const heading = line.match(/^#{1,6}\s+(.+?)(?:\s+#+)?$/); // ✅ 수정
    if (heading) { // ✅ 수정
      flushText(); // ✅ 수정
      blocks.push({ type: "heading", text: heading[1] }); // ✅ 수정
      continue; // ✅ 수정
    } // ✅ 수정
    if (/^(?:-{2,}|(?:\*\s*){3,}|(?:_\s*){3,})$/.test(line)) { // ✅ 수정
      flushText(); // ✅ 수정
      blocks.push({ type: "divider" }); // ✅ 수정
      continue; // ✅ 수정
    } // ✅ 수정
    const sourceItems = parseSourceLine(line); // ✅ 수정
    if (sourceItems.length > 0) { // ✅ 수정
      flushText(); // ✅ 수정
      blocks.push({ type: "sources", items: sourceItems }); // ✅ 수정
      continue; // ✅ 수정
    } // ✅ 수정

    if (isTableRow(line) && isTableDivider(lines[index + 1]?.trim() || "")) { // ✅ 수정
      flushText(); // ✅ 수정
      const headers = parseTableRow(line); // ✅ 수정
      const rows: string[][] = []; // ✅ 수정
      index += 2; // ✅ 수정
      while (index < lines.length && isTableRow(lines[index].trim())) { // ✅ 수정
        rows.push(parseTableRow(lines[index].trim())); // ✅ 수정
        index += 1; // ✅ 수정
      } // ✅ 수정
      index -= 1; // ✅ 수정
      blocks.push({ type: "table", headers, rows }); // ✅ 수정
      continue; // ✅ 수정
    } // ✅ 수정

    if (/^[-*•]\s+/.test(line)) { // ✅ 수정
      flushText(); // ✅ 수정
      const items: string[] = []; // ✅ 수정
      while (index < lines.length && /^[-*•]\s+/.test(lines[index].trim())) { // ✅ 수정
        items.push(lines[index].trim().replace(/^[-*•]\s+/, "")); // ✅ 수정
        index++; // ✅ 수정
      } // ✅ 수정
      index--; // ✅ 수정
      blocks.push({ type: "bullets", items }); // ✅ 수정
      continue; // ✅ 수정
    } // ✅ 수정

    const steps: string[] = []; // ✅ 수정
    let stepCursor = index; // ✅ 수정
    while (stepCursor < lines.length) { // ✅ 수정
      const match = lines[stepCursor].trim().match(/^\d+[.)]\s+(.+)$/); // ✅ 수정
      if (!match) break; // ✅ 수정
      steps.push(match[1]); // ✅ 수정
      stepCursor += 1; // ✅ 수정
    } // ✅ 수정
    if (steps.length >= 1) { // ✅ 수정
      flushText(); // ✅ 수정
      blocks.push({ type: "steps", items: steps }); // ✅ 수정
      index = stepCursor - 1; // ✅ 수정
      continue; // ✅ 수정
    } // ✅ 수정

    textBuffer.push(lines[index]); // ✅ 수정
  } // ✅ 수정
  flushText(); // ✅ 수정
  return blocks; // ✅ 수정
} // ✅ 수정

function isTableRow(line: string) { // ✅ 수정
  return line.startsWith("|") && line.endsWith("|") && line.split("|").length >= 4; // ✅ 수정
} // ✅ 수정

function isTableDivider(line: string) { // ✅ 수정
  return /^(\|\s*:?-+:?\s*)+\|$/.test(line); // ✅ 수정
} // ✅ 수정

function parseTableRow(line: string) { // ✅ 수정
  return line.split("|").slice(1, -1).map((cell) => cell.trim()); // ✅ 수정
} // ✅ 수정

function parseSourceLine(line: string) { // ✅ 수정
  const match = line.match(/^(?:📄\s*)?(?:출처|참고|참고 문서)\s*[:：]\s*(.+)$/); // ✅ 수정
  if (!match?.[1]) return []; // ✅ 수정
  return match[1].split(/[,，]/).map((item) => item.trim()).filter(Boolean); // ✅ 수정
} // ✅ 수정

function cleanMarkdown(value: string) { // ✅ 수정
  return value.replace(/\*\*/g, "").replace(/^[-•]\s+/gm, "• ").trim(); // ✅ 수정
} // ✅ 수정

function normalizeSourceName(value: string) { // ✅ 수정
  return cleanMarkdown(value).replace(/^["'“”‘’]+|["'“”‘’.,，。]+$/g, "").trim().toLowerCase(); // ✅ 수정
} // ✅ 수정

const styles = StyleSheet.create({ // ✅ 수정
  sectionHeading: { fontSize: 17, lineHeight: 25, fontWeight: "700", color: colors.primary, marginTop: 7 }, // ✅ 수정
  answerDivider: { height: 1, backgroundColor: colors.line, marginVertical: 5 }, // ✅ 수정
  bulletDot: { color: colors.primary, fontSize: 16, lineHeight: 24, width: 12 }, // ✅ 수정
  bulletText: { flex: 1, color: colors.ink, fontSize: 15, lineHeight: 24 }, // ✅ 수정
  inlineStrong: { fontWeight: "700" }, // ✅ 수정
  inlineCode: { backgroundColor: colors.surfaceSoft, color: colors.primary }, // ✅ 수정
  row: { // ✅ 수정
    marginBottom: 20, // ✅ 수정
    flexDirection: "row" // ✅ 수정
  }, // ✅ 수정
  aiRow: { // ✅ 수정
    alignItems: "flex-start", // ✅ 수정
    gap: 8 // ✅ 수정
  }, // ✅ 수정
  userRow: { // ✅ 수정
    justifyContent: "flex-end" // ✅ 수정
  }, // ✅ 수정
  aiAvatar: { // ✅ 수정
    width: 22, // ✅ 수정
    height: 28, // ✅ 수정
    borderRadius: 0, // ✅ 수정
    backgroundColor: "transparent", // ✅ 수정
    borderWidth: 0, // ✅ 수정
    borderColor: colors.line, // ✅ 수정
    alignItems: "center", // ✅ 수정
    justifyContent: "center", // ✅ 수정
    marginTop: 2 // ✅ 수정
  }, // ✅ 수정
  aiAvatarText: { // ✅ 수정
    fontSize: 11, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: colors.primary // ✅ 수정
  }, // ✅ 수정
  bubble: { // ✅ 수정
    maxWidth: "88%", // ✅ 수정
    borderRadius: 8, // ✅ 수정
    paddingHorizontal: 15, // ✅ 수정
    paddingVertical: 12 // ✅ 수정
  }, // ✅ 수정
  userBubble: { // ✅ 수정
    backgroundColor: colors.surfaceSoft, // ✅ 수정
    borderBottomRightRadius: 8 // ✅ 수정
  }, // ✅ 수정
  aiBubble: { // ✅ 수정
    maxWidth: "100%", // ✅ 수정
    backgroundColor: "transparent", // ✅ 수정
    borderWidth: 0, // ✅ 수정
    borderColor: colors.line, // ✅ 수정
    borderBottomLeftRadius: 5,  // ✅ 수정
    paddingHorizontal: 0, // ✅ 수정
    paddingVertical: 4, // ✅ 수정
    flex: 1, // ✅ 수정
    flexShrink: 1, // ✅ 수정
    minWidth: 0, // ✅ 수정
  }, // ✅ 수정
  structuredWrap: { // ✅ 수정
    gap: 10 // ✅ 수정
  }, // ✅ 수정
  text: { // ✅ 수정
    fontSize: 15, // ✅ 수정
    lineHeight: 24, // ✅ 수정
    fontWeight: "400" // ✅ 수정
  }, // ✅ 수정
  userText: { // ✅ 수정
    color: colors.ink // ✅ 수정
  }, // ✅ 수정
  aiText: { // ✅ 수정
    color: colors.ink // ✅ 수정
  }, // ✅ 수정
  tableScroll: { // ✅ 수정
    maxWidth: "100%" // ✅ 수정
  }, // ✅ 수정
  table: { // ✅ 수정
    overflow: "hidden", // ✅ 수정
    minWidth: 280, // ✅ 수정
    borderRadius: 8, // ✅ 수정
    borderWidth: 1, // ✅ 수정
    borderColor: colors.line // ✅ 수정
  }, // ✅ 수정
  tableRow: { // ✅ 수정
    flexDirection: "row", // ✅ 수정
    borderBottomWidth: 1, // ✅ 수정
    borderBottomColor: colors.line // ✅ 수정
  }, // ✅ 수정
  tableCell: { // ✅ 수정
    width: 96, // ✅ 수정
    paddingHorizontal: 9, // ✅ 수정
    paddingVertical: 9, // ✅ 수정
    borderRightWidth: 1, // ✅ 수정
    borderRightColor: colors.line, // ✅ 수정
    fontSize: 14, // ✅ 수정
    lineHeight: 21, // ✅ 수정
    fontWeight: "400", // ✅ 수정
    color: colors.ink // ✅ 수정
  }, // ✅ 수정
  numberCell: { width: 130, textAlign: "right", fontVariant: ["tabular-nums"] }, // ✅ 수정
  descriptionCell: { width: 216 }, // ✅ 수정
  alternateRow: { backgroundColor: colors.surfaceSoft }, // ✅ 수정
  tableHeaderCell: { // ✅ 수정
    backgroundColor: colors.surfaceSoft, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: colors.ink // ✅ 수정
  }, // ✅ 수정
  stepsWrap: { // ✅ 수정
    gap: 8 // ✅ 수정
  }, // ✅ 수정
  stepRow: { // ✅ 수정
    flexDirection: "row", // ✅ 수정
    alignItems: "flex-start", // ✅ 수정
    gap: 9 // ✅ 수정
  }, // ✅ 수정
  stepBadge: { // ✅ 수정
    width: 24, // ✅ 수정
    height: 24, // ✅ 수정
    borderRadius: 4, // ✅ 수정
    backgroundColor: colors.surfaceSoft, // ✅ 수정
    alignItems: "center", // ✅ 수정
    justifyContent: "center", // ✅ 수정
    marginTop: 1 // ✅ 수정
  }, // ✅ 수정
  stepBadgeText: { // ✅ 수정
    fontSize: 11, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: colors.primary // ✅ 수정
  }, // ✅ 수정
  stepText: { // ✅ 수정
    flex: 1, // ✅ 수정
    fontSize: 14, // ✅ 수정
    lineHeight: 21, // ✅ 수정
    fontWeight: "500", // ✅ 수정
    color: colors.ink // ✅ 수정
  }, // ✅ 수정
  sourcesCard: { // ✅ 수정
    borderRadius: 0, // ✅ 수정
    backgroundColor: "transparent", // ✅ 수정
    borderWidth: 0, // ✅ 수정
    borderColor: colors.line, // ✅ 수정
    paddingHorizontal: 0, // ✅ 수정
    paddingVertical: 10, // ✅ 수정
    gap: 5, // ✅ 수정
    borderTopWidth: 1, // ✅ 수정
    borderTopColor: colors.line, // ✅ 수정
  }, // ✅ 수정
  sourcesTitle: { // ✅ 수정
    fontSize: 11, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: colors.primary // ✅ 수정
  }, // ✅ 수정
  sourceLine: { // ✅ 수정
    flexDirection: "row", // ✅ 수정
    gap: 5, // ✅ 수정
    borderRadius: 8, // ✅ 수정
    paddingVertical: 2 // ✅ 수정
  }, // ✅ 수정
  sourceDot: { // ✅ 수정
    fontSize: 13, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: colors.primary // ✅ 수정
  }, // ✅ 수정
  sourceLineText: { // ✅ 수정
    flex: 1, // ✅ 수정
    fontSize: 12, // ✅ 수정
    lineHeight: 17, // ✅ 수정
    fontWeight: "400", // ✅ 수정
    color: colors.muted // ✅ 수정
  }, // ✅ 수정
  sources: { // ✅ 수정
    marginTop: 10, // ✅ 수정
    gap: 6 // ✅ 수정
  }, // ✅ 수정
  sourcePill: { // ✅ 수정
    overflow: "hidden", // ✅ 수정
    alignSelf: "flex-start", // ✅ 수정
    borderRadius: radius.pill, // ✅ 수정
    backgroundColor: colors.primarySoft, // ✅ 수정
    paddingHorizontal: 10, // ✅ 수정
    paddingVertical: 6 // ✅ 수정
  }, // ✅ 수정
  sourceText: { // ✅ 수정
    maxWidth: 210, // ✅ 수정
    fontSize: 11, // ✅ 수정
    fontWeight: "500", // ✅ 수정
    color: colors.primary // ✅ 수정
  }, // ✅ 수정
  pressed: { // ✅ 수정
    opacity: 0.68 // ✅ 수정
  } // ✅ 수정
}); // ✅ 수정
