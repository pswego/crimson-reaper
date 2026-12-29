# 집행인과 역병의의 내려찍기 (다른 이미지 AI 용)

글로만 자세를 시키면 뒤를 치는 줄의 무기가 땅을 향해 온다(2026-12-29 에 세 번). 그래서 자세가 다 맞는 견본(`ref_pose_chop.png`, 태엽 인형의 내려찍기)을 주고 인물만 바꾸게 한다.
새 채팅에서 사진 두 장을 이 순서로 첨부하고 프롬프트를 통째로 보낸다. 받은 그림은 적힌 이름으로 저장소 루트에 둔다.

## 역병의

첨부: `ref_pose_chop.png`, 루트의 `char_plague_atk1.png`. 받은 파일 이름: `char_plague_atk2.png`

```text
Edit IMAGE 1. IMAGE 1 is the POSE SAMPLE: a sheet of 24 frames, 4 rows x 6 frames, on a flat green background. IMAGE 2 shows MY HERO from the front, three-quarter front, three-quarter back and back.
TASK: replace the character in all 24 frames of IMAGE 1 with the hero from IMAGE 2. Go frame by frame. In every frame copy from IMAGE 1: the position in the grid, the direction the body faces, the pose of both arms and legs, and the exact angle of the weapon. Copy from IMAGE 2: the hero's head, clothes, colours, body proportions, pixel style and weapon.
HERO: a plague doctor with a wide-brimmed flat black hat, a beak mask with two round bright teal lenses, and a plain very dark brown coat with teal lining only at the hem, no shoulder cape.
WEAPON: replace the sword with the narrow silver bone saw with a pointed tip from IMAGE 2. It points exactly where the sword points in IMAGE 1. One weapon per frame, same size in all 24 frames.
CHECK EVERY ROW: Row 1 is seen from the front, both teal lenses visible, the beak pointing straight down in the middle of the face; in frames 4 and 5 the weapon points straight DOWN. Row 2 is three-quarter front; in frames 4 and 5 the weapon points down-right. Rows 3 and 4 are seen from BEHIND in all 6 frames: only the back of the hat and the coat, no eyes, no beak. In row 4, frames 2 to 6, the weapon is ABOVE the head and points UP, never down.
Nothing from the sample character may remain: no blond hair, no golden key, no ivory armour, no sword.
Output one sharp PNG, 1536x1024, flat pure green #00FF00 background, chunky pixel art with a 1-pixel near-black outline. No text, no lines, no effects, no shadows.
```

## 집행인

첨부: `ref_pose_chop.png`, 루트의 `char_headsman_atk1.png`. 받은 파일 이름: `char_headsman_atk2.png`

```text
Edit IMAGE 1. IMAGE 1 is the POSE SAMPLE: a sheet of 24 frames, 4 rows x 6 frames, on a flat green background. IMAGE 2 shows MY HERO from the front, three-quarter front, three-quarter back and back.
TASK: replace the character in all 24 frames of IMAGE 1 with the hero from IMAGE 2. Go frame by frame. In every frame copy from IMAGE 1: the position in the grid, the direction the body faces, the pose of both arms and legs, and the exact angle of the weapon. Copy from IMAGE 2: the hero's head, clothes, colours, body proportions, pixel style and weapon.
HERO: an executioner in a tall pointed dark blood-red hood, black face opening with two round yellow eyes, short blood-red robe with a brown leather belt, small dark red cape, dark boots.
WEAPON: replace the sword with the short-handled axe with a big broad silver steel blade from IMAGE 2, held with both hands. It points exactly where the sword points in IMAGE 1. One weapon per frame, same size in all 24 frames.
CHECK EVERY ROW: Row 1 is seen from the front, both yellow eyes visible; in frames 4 and 5 the weapon points straight DOWN. Row 2 is three-quarter front; in frames 4 and 5 the weapon points down-right. Rows 3 and 4 are seen from BEHIND in all 6 frames: only the back of the hood and the cape, no eyes, no black face opening. In row 4, frames 2 to 6, the weapon is ABOVE the head and points UP, never down.
Nothing from the sample character may remain: no blond hair, no golden key, no ivory armour, no sword.
Output one sharp PNG, 1536x1024, flat pure green #00FF00 background, chunky pixel art with a 1-pixel near-black outline. No text, no lines, no effects, no shadows.
```
