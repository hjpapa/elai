# C33 새 그림 · codex/33-item-art

## 1단계

icon-item-echo-crystal, icon-item-mirage-sand, icon-item-number-shell, icon-item-lens-shard, icon-item-comet-piece, icon-item-word-feather, icon-item-fair-stone, icon-item-rainbow-shard 완료. 남은 키 없음. 아틀라스 2048×2048. 메아리 물결과 숫자 2, 저울 등 모양을 달리했어요. 덩굴 조각을 포함한 9종을 한 줄로 비교했어요.

## 2단계

icon-item-honey-apple, icon-item-big-jelly, icon-item-basket, icon-item-clover, icon-item-flower-crown, icon-item-crystal-band, icon-item-sand-hood, icon-item-feather-cap, icon-item-star-beanie, icon-item-rainbow-cap 완료. 남은 키 없음. 아틀라스 2048×2048. 아이콘을 어두운 창과 크림 바탕에서 비교한 뒤 작은 모자 여섯 개의 높이를 키웠어요.

## 3단계

equip-hat-flower, equip-hat-crystal, equip-hat-sand, equip-hat-feather, equip-hat-beanie, equip-hat-rainbow 완료. 남은 키 없음. 아틀라스 2048×2048. 주인공 10프레임에 겹쳐 숲지기 모자와 비교했어요. 걷는 두 자세에서 2px씩 올렸고 눈을 가리지 않아요.

## 4단계

prop-flower-arch, prop-rainbow-pond, prop-robi-statue, prop-challenge-board 완료. 남은 키 없음. 아틀라스 2048×2048. 바닥 타일과 기존 분수·수정·깃발을 나란히 봤어요. 아래는 통합 뒤 검토할 제안이에요.

| 키 | 발밑 그림자 너비(논리 px) | 불빛(높이, 반지름, 색) |
|---|---|---|
| prop-flower-arch | 없음(기둥 두 개) | 없음 |
| prop-rainbow-pond | 없음 | 20%, 10, 하늘색 |
| prop-robi-statue | 18 | 89%, 5, 금색 |
| prop-challenge-board | 20 | 없음 |

## 5단계

icon-item-data-vest, icon-item-research-boots, icon-item-star-cap, icon-item-scribe-brush, icon-item-ethics-cloak, equip-hat-star, equip-tool-scribe 완료. 남은 키 없음. 아틀라스 2048×2048. 아이콘 5개, 모자와 붓을 연결했어요. 10프레임에서 기존 손과 머리의 움직임을 따라가요. 5193 일반 체험에서 별길 모자와 붓을 착용해 맵에 연결된 키를 확인하고 가방에서 무지개 조각을 열었어요.

각 단계에서 assets 생성, 테스트 66개 파일 575개와 빌드, 5193 갤러리 확인을 마쳤어요. 총 282개 모두 밀도 2, 누락 0개. 기존 팔레트 64색 외에 필요한 색은 없어요. 검토판은 assets-preview/compare-33-1.png부터 compare-33-5.png까지이며 왼쪽은 5193 갤러리의 임시 그림, 오른쪽은 새 그림이에요. 검토 도구의 두 번째 인자는 작업 전 갤러리 캡처 파일(tmp33.json)이에요. 검토판과 캡처는 커밋하지 않아요.

Claude가 특히 작은 크기의 수정 머리띠와 걷는 자세의 붓을 봐 주세요. 그림자와 불빛은 담당 파일 범위 밖이라 제안만 남겼어요. 사용자 요청대로 작업별 한 커밋이에요.
