// ✅ 수정: 모바일 ChatBubble의 구조 분석을 같은 방식으로 웹에 적용합니다.
(function () {
"use strict";
function parseAssistantBlocks(text) {
    const lines = text.split(/\r?\n/); // ✅ 수정
    const blocks = []; // ✅ 수정
    const textBuffer = []; // ✅ 수정
    const flushText = () => {
        const nextText = textBuffer.join("\n").trim(); // ✅ 수정
        if (nextText)
            blocks.push({ type: "text", text: nextText }); // ✅ 수정
        textBuffer.length = 0; // ✅ 수정
    }; // ✅ 수정
    for (let index = 0; index < lines.length; index += 1) { // ✅ 수정
        const line = lines[index].trim(); // ✅ 수정
        if (!line) {
            flushText();
            continue;
        } // ✅ 수정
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
            const rows = []; // ✅ 수정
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
            const items = []; // ✅ 수정
            while (index < lines.length && /^[-*•]\s+/.test(lines[index].trim())) { // ✅ 수정
                items.push(lines[index].trim().replace(/^[-*•]\s+/, "")); // ✅ 수정
                index++; // ✅ 수정
            } // ✅ 수정
            index--; // ✅ 수정
            blocks.push({ type: "bullets", items }); // ✅ 수정
            continue; // ✅ 수정
        } // ✅ 수정
        const steps = []; // ✅ 수정
        let stepCursor = index; // ✅ 수정
        while (stepCursor < lines.length) { // ✅ 수정
            const match = lines[stepCursor].trim().match(/^\d+[.)]\s+(.+)$/); // ✅ 수정
            if (!match)
                break; // ✅ 수정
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
function isTableRow(line) {
    return line.startsWith("|") && line.endsWith("|") && line.split("|").length >= 4; // ✅ 수정
} // ✅ 수정
function isTableDivider(line) {
    return /^(\|\s*:?-+:?\s*)+\|$/.test(line); // ✅ 수정
} // ✅ 수정
function parseTableRow(line) {
    return line.split("|").slice(1, -1).map((cell) => cell.trim()); // ✅ 수정
} // ✅ 수정
function parseSourceLine(line) {
    const match = line.match(/^(?:📄\s*)?(?:출처|참고|참고 문서)\s*[:：]\s*(.+)$/); // ✅ 수정
    if (!match?.[1])
        return []; // ✅ 수정
    return match[1].split(/[,，]/).map((item) => item.trim()).filter(Boolean); // ✅ 수정
} // ✅ 수정
    function escape(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#039;' })[char]);
    }
    function inline(text) {
        return String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map(part => {
            if (part.startsWith('**') && part.endsWith('**')) return `<strong>${escape(part.slice(2,-2))}</strong>`;
            if (part.startsWith('`') && part.endsWith('`')) return `<code>${escape(part.slice(1,-1))}</code>`;
            return escape(part);
        }).join('');
    }
    function render(text) {
        return parseAssistantBlocks(String(text || '')).map(block => {
            if (block.type === 'heading') return `<h4>${inline(block.text)}</h4>`;
            if (block.type === 'divider') return '<hr class="asso-answer-divider">';
            if (block.type === 'table') return `<div class="asso-answer-table-wrap" tabindex="0" role="region" aria-label="답변 표"><table class="asso-answer-table"><thead><tr>${block.headers.map(header => `<th scope="col">${inline(header)}</th>`).join('')}</tr></thead><tbody>${block.rows.map(row => `<tr>${block.headers.map((_, index) => `<td>${inline(row[index] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
            if (block.type === 'steps' || block.type === 'bullets') {
                const tag = block.type === 'steps' ? 'ol' : 'ul';
                return `<${tag} class="asso-answer-list">${block.items.map((item,index) => `<li><span class="${block.type === 'steps' ? 'asso-answer-step' : 'asso-answer-bullet'}" aria-hidden="true">${block.type === 'steps' ? index + 1 : '•'}</span><div>${inline(item)}</div></li>`).join('')}</${tag}>`;
            }
            if (block.type === 'sources') return typeof window.renderSourceCards === 'function' ? window.renderSourceCards(block.items) : `<p>${inline('출처: '+block.items.join(', '))}</p>`;
            return `<p>${inline(block.text)}</p>`;
        }).join('');
    }
    window.renderMobileAIAnswer = render;
    window.parseMobileAssistantBlocks = parseAssistantBlocks;
})();
