import { Ionicons } from "@expo/vector-icons"; // ✅ 수정
import { useEffect, useState } from "react"; // ✅ 수정
import { Alert, Image, Linking, Pressable, StyleSheet, Text, View } from "react-native"; // ✅ 수정
import { colors, radius } from "@/constants/theme";
import { createTeamChatAttachmentUrl } from "@/services/assoai"; // ✅ 수정
import type { TeamMessage } from "@/types";

type TeamMessageBubbleProps = {
  message: TeamMessage;
};

type ChatAttachmentPayload = { // ✅ 수정
  type: "file"; // ✅ 수정
  fileName?: string; // ✅ 수정
  storageKey?: string; // ✅ 수정
  sizeBytes?: number; // ✅ 수정
  mimeType?: string; // ✅ 수정
}; // ✅ 수정

function parseTeamMessagePayload(text: string): { type: "text"; text: string } | ChatAttachmentPayload { // ✅ 수정
  if (!text.startsWith("__CHAT_FILE__")) return { type: "text", text }; // ✅ 수정
  try { // ✅ 수정
    return { type: "file", ...JSON.parse(text.replace("__CHAT_FILE__", "")) }; // ✅ 수정
  } catch { // ✅ 수정
    return { type: "text", text }; // ✅ 수정
  } // ✅ 수정
} // ✅ 수정

function formatAttachmentSize(sizeBytes = 0) { // ✅ 수정
  if (sizeBytes >= 1024 * 1024) return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`; // ✅ 수정
  if (sizeBytes >= 1024) return `${Math.round(sizeBytes / 1024)} KB`; // ✅ 수정
  return `${sizeBytes} B`; // ✅ 수정
} // ✅ 수정

function getAttachmentLabel(fileName = "", mimeType = "") { // ✅ 수정
  const extension = fileName.includes(".") ? fileName.split(".").pop()?.toUpperCase() || "FILE" : "FILE"; // ✅ 수정
  if (mimeType.includes("pdf")) return "PDF"; // ✅ 수정
  if (mimeType.includes("presentation")) return "PPT"; // ✅ 수정
  if (mimeType.includes("word")) return "DOC"; // ✅ 수정
  if (mimeType.includes("spreadsheet")) return "XLS"; // ✅ 수정
  return extension.slice(0, 4); // ✅ 수정
} // ✅ 수정

export function TeamMessageBubble({ message }: TeamMessageBubbleProps) {
  const payload = parseTeamMessagePayload(message.text); // ✅ 수정
  const isUploadingAttachment = !!message.uploadStatus; // ✅ 수정
  const isImageAttachment = payload.type === "file" && isImageFile(payload.fileName, payload.mimeType); // ✅ 수정
  const isPlainImageAttachment = isImageAttachment && !isUploadingAttachment; // ✅ 수정
  const attachmentStorageKey = payload.type === "file" ? payload.storageKey : undefined; // ✅ 수정
  const [imageUrl, setImageUrl] = useState<string | null>(null); // ✅ 수정

  useEffect(() => { // ✅ 수정
    let mounted = true; // ✅ 수정
    if (!isImageAttachment || !attachmentStorageKey) { // ✅ 수정
      setImageUrl(null); // ✅ 수정
      return () => { mounted = false; }; // ✅ 수정
    } // ✅ 수정
    createTeamChatAttachmentUrl(attachmentStorageKey) // ✅ 수정
      .then((url) => { if (mounted) setImageUrl(url); }) // ✅ 수정
      .catch(() => { if (mounted) setImageUrl(null); }); // ✅ 수정
    return () => { mounted = false; }; // ✅ 수정
  }, [attachmentStorageKey, isImageAttachment]); // ✅ 수정

  const openAttachment = async () => { // ✅ 수정
    if (payload.type !== "file" || !payload.storageKey) return; // ✅ 수정
    try { // ✅ 수정
      const url = await createTeamChatAttachmentUrl(payload.storageKey); // ✅ 수정
      await Linking.openURL(url); // ✅ 수정
    } catch (error) { // ✅ 수정
      Alert.alert("파일 열기 실패", error instanceof Error ? error.message : "첨부파일을 열지 못했습니다."); // ✅ 수정
    } // ✅ 수정
  }; // ✅ 수정

  return (
    <View style={[styles.row, message.mine && styles.mineRow]}>
      {!message.mine ? (
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{message.author.slice(0, 1)}</Text>
        </View>
      ) : null}
      <View style={[styles.wrap, message.mine && styles.mineWrap]}>
        {!message.mine ? (
          <View style={styles.metaRow}>
            <Text style={styles.author}>{message.author}</Text>
          </View>
        ) : null}
        <View style={[styles.bubble, message.mine && styles.mineBubble, message.author === "Asso AI" && styles.aiBubble, isPlainImageAttachment && styles.imageBubble, isUploadingAttachment && styles.uploadBubble]}> 
          {isUploadingAttachment ? ( // ✅ 수정
            <UploadingAttachment message={message} /> // ✅ 수정
          ) : payload.type === "file" && isImageAttachment ? ( // ✅ 수정
            <Pressable style={styles.imageAttachmentCard} onPress={openAttachment}> 
              {imageUrl ? ( // ✅ 수정
                <Image source={{ uri: imageUrl }} style={styles.attachmentImage} resizeMode="cover" /> // ✅ 수정
              ) : ( // ✅ 수정
                <View style={styles.imagePlaceholder}> 
                  <Text style={[styles.attachmentMeta, message.mine && styles.mineAttachmentMeta]}>이미지 불러오는 중</Text>
                </View>
              )} 
            </Pressable>
          ) : payload.type === "file" ? ( // ✅ 수정
            <Pressable style={styles.attachmentCard} onPress={openAttachment}> 
              <View style={[styles.attachmentIcon, message.mine && styles.mineAttachmentIcon]}>
                <Text style={[styles.attachmentIconText, message.mine && styles.mineText]}>{getAttachmentLabel(payload.fileName, payload.mimeType)}</Text>
              </View>
              <View style={styles.attachmentCopy}>
                <Text style={[styles.attachmentName, message.mine && styles.mineText]} numberOfLines={1}>{payload.fileName || "첨부파일"}</Text>
                <Text style={[styles.attachmentMeta, message.mine && styles.mineAttachmentMeta]} numberOfLines={1}>{formatAttachmentSize(payload.sizeBytes || 0)} · 탭해서 열기</Text>
              </View>
            </Pressable>
          ) : (
            <Text style={[styles.text, message.mine && styles.mineText]}>{payload.text}</Text>
          )}
        </View>
        <Text style={[styles.time, message.mine && styles.mineTime]}>{message.time}</Text>
      </View>
    </View>
  );
}

function UploadingAttachment({ message }: { message: TeamMessage }) { // ✅ 수정
  const progress = Math.max(1, Math.min(100, Math.round(message.uploadProgress || 1))); // ✅ 수정
  const isImage = isImageFile(message.uploadFileName, message.uploadMimeType); // ✅ 수정
  const failed = message.uploadStatus === "failed"; // ✅ 수정
  if (isImage) { // ✅ 수정
    return ( // ✅ 수정
      <View style={styles.uploadImageCard}> 
        {message.uploadLocalUri ? ( // ✅ 수정
          <Image source={{ uri: message.uploadLocalUri }} style={styles.uploadImagePreview} resizeMode="cover" /> // ✅ 수정
        ) : ( // ✅ 수정
          <View style={styles.uploadImageFallback}><Ionicons name="image-outline" size={28} color="#FFFFFF" /></View> // ✅ 수정
        )} 
        <View style={styles.uploadImageOverlay}> 
          <Text style={styles.uploadPercent}>{failed ? "실패" : `${progress}%`}</Text>
          <View style={styles.uploadProgressTrack}> 
            <View style={[styles.uploadProgressFill, { width: `${failed ? progress : progress}%` }, failed && styles.failedProgressFill]} /> 
          </View>
        </View>
      </View>
    ); // ✅ 수정
  } // ✅ 수정
  return ( // ✅ 수정
    <View style={styles.uploadFileCard}> 
      <View style={styles.uploadFileIcon}> 
        <Text style={styles.uploadFileIconText}>{getAttachmentLabel(message.uploadFileName, message.uploadMimeType)}</Text>
      </View>
      <View style={styles.uploadFileCopy}> 
        <Text style={styles.uploadFileName} numberOfLines={1}>{message.uploadFileName || "첨부파일"}</Text>
        <Text style={styles.uploadFileMeta}>{failed ? "업로드 실패" : `업로드 중 ${progress}%`}</Text>
        <View style={styles.uploadFileProgressTrack}> 
          <View style={[styles.uploadFileProgressFill, { width: `${failed ? progress : progress}%` }, failed && styles.failedProgressFill]} /> 
        </View>
      </View>
    </View>
  ); // ✅ 수정
} // ✅ 수정

function isImageFile(fileName = "", mimeType = "") { // ✅ 수정
  return mimeType.toLowerCase().startsWith("image/") || /\.(jpe?g|png|gif|webp|heic|heif)$/i.test(fileName); // ✅ 수정
} // ✅ 수정

const styles = StyleSheet.create({ // ✅ 수정
  row: { // ✅ 수정
    marginBottom: 14, // ✅ 수정
    flexDirection: "row", // ✅ 수정
    alignItems: "flex-end", // ✅ 수정
    gap: 9 // ✅ 수정
  }, // ✅ 수정
  mineRow: { // ✅ 수정
    justifyContent: "flex-end" // ✅ 수정
  }, // ✅ 수정
  avatar: { // ✅ 수정
    width: 34, // ✅ 수정
    height: 34, // ✅ 수정
    borderRadius: 8, // ✅ 수정
    backgroundColor: colors.surfaceSoft, // ✅ 수정
    borderWidth: 0, // ✅ 수정
    borderColor: colors.line, // ✅ 수정
    alignItems: "center", // ✅ 수정
    justifyContent: "center" // ✅ 수정
  }, // ✅ 수정
  avatarText: { // ✅ 수정
    fontSize: 13, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: colors.ink // ✅ 수정
  }, // ✅ 수정
  wrap: { // ✅ 수정
    maxWidth: "78%" // ✅ 수정
  }, // ✅ 수정
  mineWrap: { // ✅ 수정
    alignItems: "flex-end" // ✅ 수정
  }, // ✅ 수정
  metaRow: { // ✅ 수정
    marginBottom: 5, // ✅ 수정
    flexDirection: "row", // ✅ 수정
    alignItems: "center", // ✅ 수정
    gap: 6 // ✅ 수정
  }, // ✅ 수정
  author: { // ✅ 수정
    fontSize: 12, // ✅ 수정
    fontWeight: "500", // ✅ 수정
    color: colors.ink // ✅ 수정
  }, // ✅ 수정
  bubble: { // ✅ 수정
    borderRadius: 10, // ✅ 수정
    borderBottomLeftRadius: 6, // ✅ 수정
    backgroundColor: colors.surfaceSoft, // ✅ 수정
    borderWidth: 0, // ✅ 수정
    borderColor: colors.line, // ✅ 수정
    paddingHorizontal: 14, // ✅ 수정
    paddingVertical: 10 // ✅ 수정
  }, // ✅ 수정
  mineBubble: { // ✅ 수정
    borderBottomLeftRadius: 10, // ✅ 수정
    borderBottomRightRadius: 6, // ✅ 수정
    backgroundColor: colors.primary, // ✅ 수정
    borderColor: colors.primary // ✅ 수정
  }, // ✅ 수정
  aiBubble: { // ✅ 수정
    backgroundColor: colors.primarySoft, // ✅ 수정
    borderColor: colors.primarySoft // ✅ 수정
  }, // ✅ 수정
  imageBubble: { // ✅ 수정
    paddingHorizontal: 0, // ✅ 수정
    paddingVertical: 0, // ✅ 수정
    backgroundColor: "transparent", // ✅ 수정
    borderWidth: 0 // ✅ 수정
  }, // ✅ 수정
  uploadBubble: { // ✅ 수정
    paddingHorizontal: 6, // ✅ 수정
    paddingVertical: 6, // ✅ 수정
    backgroundColor: colors.primary // ✅ 수정
  }, // ✅ 수정
  text: { // ✅ 수정
    fontSize: 14, // ✅ 수정
    lineHeight: 23, // ✅ 수정
    fontWeight: "400", // ✅ 수정
    color: colors.ink // ✅ 수정
  }, // ✅ 수정
  attachmentCard: { // ✅ 수정
    minWidth: 210, // ✅ 수정
    maxWidth: 260, // ✅ 수정
    flexDirection: "row", // ✅ 수정
    alignItems: "center", // ✅ 수정
    gap: 10 // ✅ 수정
  }, // ✅ 수정
  imageAttachmentCard: { // ✅ 수정
    width: 230, // ✅ 수정
    overflow: "hidden" // ✅ 수정
  }, // ✅ 수정
  attachmentImage: { // ✅ 수정
    width: 230, // ✅ 수정
    height: 170, // ✅ 수정
    borderRadius: 8, // ✅ 수정
    backgroundColor: colors.surfaceSoft // ✅ 수정
  }, // ✅ 수정
  imagePlaceholder: { // ✅ 수정
    width: 230, // ✅ 수정
    height: 170, // ✅ 수정
    borderRadius: 8, // ✅ 수정
    backgroundColor: colors.surfaceSoft, // ✅ 수정
    alignItems: "center", // ✅ 수정
    justifyContent: "center" // ✅ 수정
  }, // ✅ 수정
  uploadImageCard: { // ✅ 수정
    width: 230, // ✅ 수정
    height: 170, // ✅ 수정
    overflow: "hidden", // ✅ 수정
    borderRadius: 8, // ✅ 수정
    backgroundColor: colors.primarySoft // ✅ 수정
  }, // ✅ 수정
  uploadImagePreview: { // ✅ 수정
    width: "100%", // ✅ 수정
    height: "100%", // ✅ 수정
    opacity: 0.56 // ✅ 수정
  }, // ✅ 수정
  uploadImageFallback: { // ✅ 수정
    width: "100%", // ✅ 수정
    height: "100%", // ✅ 수정
    alignItems: "center", // ✅ 수정
    justifyContent: "center", // ✅ 수정
    backgroundColor: "rgba(15,23,42,0.26)" // ✅ 수정
  }, // ✅ 수정
  uploadImageOverlay: { // ✅ 수정
    position: "absolute", // ✅ 수정
    top: 0, // ✅ 수정
    right: 0, // ✅ 수정
    bottom: 0, // ✅ 수정
    left: 0, // ✅ 수정
    alignItems: "center", // ✅ 수정
    justifyContent: "center", // ✅ 수정
    backgroundColor: "rgba(15,23,42,0.22)", // ✅ 수정
    paddingHorizontal: 28 // ✅ 수정
  }, // ✅ 수정
  uploadPercent: { // ✅ 수정
    fontSize: 20, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: "#FFFFFF", // ✅ 수정
    marginBottom: 10 // ✅ 수정
  }, // ✅ 수정
  uploadProgressTrack: { // ✅ 수정
    width: "100%", // ✅ 수정
    height: 6, // ✅ 수정
    borderRadius: 3, // ✅ 수정
    overflow: "hidden", // ✅ 수정
    backgroundColor: "rgba(255,255,255,0.34)" // ✅ 수정
  }, // ✅ 수정
  uploadProgressFill: { // ✅ 수정
    height: "100%", // ✅ 수정
    borderRadius: 3, // ✅ 수정
    backgroundColor: "#FFFFFF" // ✅ 수정
  }, // ✅ 수정
  failedProgressFill: { // ✅ 수정
    backgroundColor: colors.coral // ✅ 수정
  }, // ✅ 수정
  uploadFileCard: { // ✅ 수정
    width: 230, // ✅ 수정
    minHeight: 68, // ✅ 수정
    flexDirection: "row", // ✅ 수정
    alignItems: "center", // ✅ 수정
    gap: 10, // ✅ 수정
    paddingHorizontal: 8, // ✅ 수정
    paddingVertical: 8 // ✅ 수정
  }, // ✅ 수정
  uploadFileIcon: { // ✅ 수정
    width: 44, // ✅ 수정
    height: 44, // ✅ 수정
    borderRadius: 8, // ✅ 수정
    alignItems: "center", // ✅ 수정
    justifyContent: "center", // ✅ 수정
    backgroundColor: "rgba(255,255,255,0.2)" // ✅ 수정
  }, // ✅ 수정
  uploadFileIconText: { // ✅ 수정
    fontSize: 10, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: "#FFFFFF" // ✅ 수정
  }, // ✅ 수정
  uploadFileCopy: { // ✅ 수정
    flex: 1, // ✅ 수정
    minWidth: 0 // ✅ 수정
  }, // ✅ 수정
  uploadFileName: { // ✅ 수정
    fontSize: 13, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: "#FFFFFF" // ✅ 수정
  }, // ✅ 수정
  uploadFileMeta: { // ✅ 수정
    marginTop: 3, // ✅ 수정
    fontSize: 11, // ✅ 수정
    fontWeight: "500", // ✅ 수정
    color: "rgba(255,255,255,0.76)" // ✅ 수정
  }, // ✅ 수정
  uploadFileProgressTrack: { // ✅ 수정
    marginTop: 8, // ✅ 수정
    height: 5, // ✅ 수정
    borderRadius: 3, // ✅ 수정
    overflow: "hidden", // ✅ 수정
    backgroundColor: "rgba(255,255,255,0.3)" // ✅ 수정
  }, // ✅ 수정
  uploadFileProgressFill: { // ✅ 수정
    height: "100%", // ✅ 수정
    borderRadius: 3, // ✅ 수정
    backgroundColor: "#FFFFFF" // ✅ 수정
  }, // ✅ 수정
  attachmentIcon: { // ✅ 수정
    width: 42, // ✅ 수정
    height: 42, // ✅ 수정
    borderRadius: 8, // ✅ 수정
    backgroundColor: colors.surfaceSoft, // ✅ 수정
    alignItems: "center", // ✅ 수정
    justifyContent: "center" // ✅ 수정
  }, // ✅ 수정
  mineAttachmentIcon: { // ✅ 수정
    backgroundColor: "rgba(255,255,255,0.18)" // ✅ 수정
  }, // ✅ 수정
  attachmentIconText: { // ✅ 수정
    fontSize: 10, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: colors.primary // ✅ 수정
  }, // ✅ 수정
  attachmentCopy: { // ✅ 수정
    flex: 1, // ✅ 수정
    minWidth: 0 // ✅ 수정
  }, // ✅ 수정
  attachmentName: { // ✅ 수정
    fontSize: 13, // ✅ 수정
    fontWeight: "600", // ✅ 수정
    color: colors.ink // ✅ 수정
  }, // ✅ 수정
  attachmentMeta: { // ✅ 수정
    marginTop: 4, // ✅ 수정
    fontSize: 11, // ✅ 수정
    fontWeight: "500", // ✅ 수정
    color: colors.muted // ✅ 수정
  }, // ✅ 수정
  mineAttachmentMeta: { // ✅ 수정
    color: "rgba(255,255,255,0.72)" // ✅ 수정
  }, // ✅ 수정
  mineText: { // ✅ 수정
    color: "#FFFFFF" // ✅ 수정
  }, // ✅ 수정
  time: { // ✅ 수정
    marginTop: 5, // ✅ 수정
    fontSize: 11, // ✅ 수정
    fontWeight: "500", // ✅ 수정
    color: colors.subtle // ✅ 수정
  }, // ✅ 수정
  mineTime: { // ✅ 수정
    color: colors.subtle // ✅ 수정
  } // ✅ 수정
}); // ✅ 수정
