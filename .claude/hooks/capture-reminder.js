// PostToolUse: 캡처성 도구 호출 뒤 Figma 기록 규칙을 상기시킴
let raw = '';
process.stdin.on('data', d => (raw += d)).on('end', () => {
  const { tool_name = '', tool_input = {} } = JSON.parse(raw || '{}');
  const isCapture = /take_screenshot|computer-use__screenshot|blender__look/.test(tool_name)
    || JSON.stringify(tool_input).includes('screenshot');
  if (!isCapture) return;
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: '캡처가 발생함. 비교·확인용 캡처라면 .claude/rules/captures.md 절차대로 captures/에 파일 저장 → Figma "Portfolio 작업 기록"에 업로드 → 설명 카드 작성. 탐색용·반복 캡처면 생략. 여러 장이면 확인이 끝난 뒤 한 번에 올려도 됨.',
    },
  }));
});
