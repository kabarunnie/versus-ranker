# 1:1 투표 순위 만들기 (versus-ranker)

**체험:** https://kabarunnie.github.io/versus-ranker/

둘 중 하나만 계속 고르면 순위표가 나와요. AI 순위표(Arena, lmarena.ai)가 공식 FAQ에서 밝힌 방식 — 익명 1:1 투표를 **Bradley-Terry** 모델로 점수화(체스 **Elo**와 비슷) — 을 선물·점심 메뉴·연말 모임 같은 내 고민에 써 보는 도구예요.

- 항목 3~12개 → 모든 짝을 한 번씩(최대 30판) 섞어서 보여 줘요. 좌우도 섞어요.
- 점수: Bradley-Terry(MM 알고리즘, 모든 판을 한꺼번에) + Elo(K=32, 한 판씩). 평균 1000으로 맞춰요.
- 결과를 1080×1350 카드(PNG)로 저장해요.
- 계산은 **내 브라우저 안에서만** 해요. 서버·분석 도구·외부 요청이 없어요.

근거: https://lmarena.ai/faq · Chiang et al., *Chatbot Arena* (2024) https://arxiv.org/abs/2403.04132

## 개발

```
npm test   # node --test (12개)
```

## 라이선스

MIT © 2026 kabarunnie · Arena와 관계없는 개인 제작물이에요.
