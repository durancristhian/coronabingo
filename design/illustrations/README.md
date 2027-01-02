# Illustrations

Coronabingo draws its own illustrations as text, and one command turns them into every file the app uses. They need no design program, paid tool or image model.

| Source | Result |
| --- | --- |
| [`dreams.txt`](dreams.txt) | `assets/dreams/<number>.svg`, the meanings of the numbers |
| [`emojis.txt`](emojis.txt) | `assets/emojis/<key>.svg`, the emojis of the room code |
| [`backgrounds.txt`](backgrounds.txt) | `public/background-cells/<name>.svg`, the pictures of the card backgrounds. `poroto`, the bean that marks a number, also makes the two cursors of `public/cursor/` |
| [`favicon.txt`](favicon.txt) | `public/favicon.ico` |

The results are generated: edit the sources, never the files. These pictures are not part of the set:

- Pokémon, Clippy and the pallbearers among the backgrounds: characters of other companies and photos of real people.
- The bingo cage, its balls and the cards: game pieces with the dark outline of the [interface](../../.better-web-ui.md).
- [Functional icons](../icons/README.md) and brand logos.

## Style

The owner chose this style on 2027-01-01. Its reference is the earlier, rounder Noto Emoji ([noto-v1](https://github.com/googlefonts/noto-emoji)). Use it as inspiration only: no drawing is copied or traced from it.

- No outline. Shapes separate by color.
- Each form has one base color and one darker shade of it, at the bottom right. Add one light mark at the top left if the form is big.
- A few big features. The smallest size decides: 48px for meanings and emojis, about 35px for backgrounds on a phone. Leave out what cannot be seen there.
- Soft, slightly uneven curves, with straight edges only for things that have them.
- The figure fills the 64-unit frame. Animals and people are usually just the head.
- People have neutral yellow faces. Eyes and mouths are ink, never pure black.
- Use only the colors of `PALETTE` in [`scripts/illustrations.ts`](../../scripts/illustrations.ts).
- Cells are gray behind a background picture, so give white objects a shade or a darker part that separates them.
- Lines that cross a form, such as the seams of a ball, go clipped inside it with `>>`, so that their ends do not stick out.
- Parts overlap clearly or stay clearly apart, at least 2 units. Parts that barely touch look like a mistake.
- A part over another of the same color needs the darker shade, such as a hand in front of a face.

Read the label of a number in [`locales/es/playerId.json`](../../locales/es/playerId.json), under `dreams`, before drawing or changing it; never go by memory. Each number shows what its label says, with an object or scene that no other number uses. Two numbers whose labels are close need different subjects, not two versions of one. For example, 7 is a revolver and 61 a shotgun, and 17 is a boy under an anvil so that he is not just another sad face. Compare the whole set before choosing a subject.

## Notation

A name and a colon start a drawing. Each line below is one form, painted over the previous ones. Lines that start with `#` are comments.

```text
basketball:
O c 32 32 29 >> o M46 0C62 24 46 50 10 54L30 66H66V0Z >> n s2.6 M32 0V64M0 32H64
ol s4 M15 16Q19 11 25 9
```

| Piece | Meaning |
| --- | --- |
| `O` | Color from `PALETTE`. Uppercase is the base, lowercase its shade and `l` at the end its light version; white, ink, face and cream have their own order |
| `c x y r` | Circle |
| `e x y rx ry [angle]` | Ellipse |
| `q x y rx ry` | Square with soft sides, good for heads |
| `M…` | SVG path |
| `s4` before the shape | Line of that width with round ends, instead of a filled form |
| `A >> B >> C` | `B` and `C` are painted only inside `A`. This is how shades are made |
| `=` at the start | Draws the form twice, mirrored around the center: eyes, ears |
| `@rotate(8 32 32)` … `/@` | Applies an SVG transform to the lines between them |

## Add or change a drawing

1. Edit the source.
2. Run `npm run generate-illustrations`. It stops if the notation is wrong or a drawing goes past the frame, which would show it cut off. In that case wrap it in `@translate(…) scale(…)` and `/@`.
3. Open `.local/illustrations.html`, which the command writes. It shows every drawing at 96, 48 and 35px, and the meaning of each number. Check that it is recognizable at the small sizes and does not look like another.
4. If you changed a background or the bean, raise `PICTURES_VERSION` in [`utils/backgroundCell.ts`](../../utils/backgroundCell.ts) and the `?v=` of the stylesheets. Otherwise, browsers keep the old picture for up to a week.
5. If you changed the bean, also update the [share images](../../docs/development.md#search-metadata), which show it.
6. A new drawing also needs its entry in the app: the [catalog](../../utils/backgroundCatalog.ts) for a background, or [`emojiGraphics`](../../utils/emojiGraphics.ts) and its labels for an emoji. See [static graphics](../../docs/development.md#static-graphics) for what saved rooms and choices depend on.

A [unit test](../../tests/unit/illustrations.test.ts) fails when a published SVG does not match its source or the versions differ.
