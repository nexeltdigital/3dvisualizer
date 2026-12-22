# Asset register

Built-in image generation tool, original generated room illustration and materials for this workspace. No reference site artwork. The demo names and SKUs are fictional. Production product photography and dimensions should come from the supplier. Sharp packs the originals into public/rooms and public/tiles. Authored mask paths are in scripts/assets.mjs and scripts/floors.mjs.

## assets/loft.png
Photorealistic premium architectural interiors photograph, landscape 3:2 frame. An airy contemporary sunlit Italian modernist living room, warm minimalist, magazine quality with beautiful styling. Eye level wide angle looking squarely across a broad open expanse of seamless light warm grey polished concrete floor occupying the bottom 45 percent of the photograph. Large ivory sculptural low linen sofa with olive and rust pillows against the back warm white plaster wall, one large striking abstract framed black and sand artwork hanging centered over it. A low substantial dark walnut circular coffee table with a few books and ceramic bowl in front on the bare floor. At right a cognac leather lounge chair, a tall olive tree by full height glass windows with cream drapes on the far right, sunlit green garden visible outside. Left third shows a second perpendicular blank plaster side wall, with a long low midcentury oak credenza and ceramic vase. Soft directional daylight spilling from right, beautiful diagonal shadows across ample unobstructed foreground floor. Cozy warm neutrals, rich wood, balanced contrast. Accurate straight verticals and single vanishing point. NO rug, NO carpet, no grout, no people, no text, no UI. Show the FLOOR and walls clearly. Full bleed.

## assets/swatches.png
Square photorealistic material texture atlas for an architectural visualization software. EXACTLY a regular 3 columns x 3 rows GRID of nine perfectly square edge-to-edge high resolution PBR diffuse scanned material textures. Zero gaps. NO borders, NO labels, NO text, NO shadows, NO perspective. All directly front facing flat texture scans filling squares, very fine natural detail and organic variation. Upper row left to right: elegant warm pale sand beige travertine limestone with fine subtle horizontal veins and pores; luxurious white Carrara marble with thin branching grey diagonal veins; light cool grey mottled concrete with small pores. Middle row: rich dark charcoal black marble with striking white and gold fine diagonal veins; golden natural oak wood grain running vertically (continuous single sheet not planks); light cream terrazzo with lots of natural stone flecks of multiple colors. Bottom row: rich deep green verde alpi marble; earthy burnt sienna red terracotta subtle texture; rustic brown walnut wood with vertical grain. Orthographic even light, no glare. NO objects. Square image.
## assets/warm.png and assets/dark.png

The built-in tool generated each atlas with this shared prompt and its individual ending below. The two sheets supplied the 18 original room references. The visible ground boundaries were traced manually. The original and derived art is included with this project.

Create a precisely aligned photographic contact sheet. Landscape 3:2 image with an EXACT 3-column × 3-row grid of nine separate rectangular landscape architectural interior photographs of the same size. ZERO spacing or margins, full bleed edge-to-edge. Natural daylight. Each room is in level straight-on one point perspective, wide-angle, camera looking slightly down to emphasize a large EMPTY expanse of seamless neutral light warm grey matte concrete flooring occupying the lower 45% of EACH frame, furniture at the back only. No people, NO RUGS, no text, no collage overlaps, no borders. Each is a tastefully styled professional interiors magazine photo, realistic materials, natural shadows, elegant and richly detailed.

### Warm ending

Warm modern Scandinavian luxury. Top row left to right: 1 living room with cream sofa and olive tree, 2 bedroom with oak platform bed, 3 bathroom with floating vanity and freestanding tub. Middle row: 4 minimalist white and oak kitchen, 5 dining room with wooden chairs, 6 stylish home office with leather chair. Bottom row: 7 a high end clothing store with display racks, 8 outdoor Mediterranean poolside courtyard, 9 balcony looking over sunny city from high rise.

### Dark ending

Distinctive moody midcentury luxury with jewel colors, walnut, big windows. Top row left to right: 1 living room with rust orange velvet sofa and a dark blue wall, 2 bedroom with sage green bed and dark walnut headboard, 3 bathroom with a black stone vessel sink. Middle row: 4 kitchen with dark green cabinetry, 5 contemporary penthouse dining room, 6 home office with walnut built-ins. Bottom row: 7 hotel reception with long stone desk, 8 outdoor patio at a mountain villa with trees, 9 seaside apartment balcony overlooking blue ocean.

## assets/scenes/0.png through assets/scenes/17.png

The built-in image generation tool used the corresponding original public/rooms/scene-N.webp as a reference for each of the 18 views. The resulting photos are 1536 × 1024. Furniture details may differ slightly. Each new photo has an individually traced floor mask. All 18 edits used this prompt.

Use case: precise-object-edit. Input is a small architectural photograph in a room flooring visualizer. Remaster this exact photograph as an exquisitely crisp high-resolution professional architectural photograph, landscape 3:2, 2048x1360 or highest available resolution. Lock the exact composition, camera and furniture placement. Reconstruct fine sharp natural details in the wood, fabrics, architecture, leaves and all metal edges. Realistic rich textures, straight verticals, high clarity throughout the frame, full depth of field. Keep daylight, natural shadows and original color tones. Preserve the full expanse of the clean light grey-taupe concrete floor. Keep the floor seamless, plain, no tiles, no seams, no rugs. Keep clear small gaps between the chair legs and below furniture showing the floor. No text, no UI, no borders. Do not crop, do not recompose.

## assets/oak.png and assets/verde.png

The built-in image generation tool remastered the Nordic Oak and Verde Alpi swatches from the original atlas with this prompt.

Precise upscale of this material swatch for a surface visualizer. Recreate exactly the same material, color, vein/grain direction, scale of features, brightness and pattern. Add fine crisp photographic surface detail at high resolution for close viewing without changing the design. Perfect orthographic front-facing seamless flat diffuse albedo texture scan, edge to edge, even lighting, square output 1536 x 1536. No frame, no labels, no text, no new objects.

## Rebuild

Run `node scripts/assets.mjs` and `node scripts/rooms.mjs` from the project root with dependencies installed. Set REFRESH_PHOTOS=1 to repack existing room images. All 19 rooms are 1536 × 1024. The oak and green marble swatches are 1254 × 1254. Other tile swatches are 410 × 410. Replace with measured manufacturer scans and authorized photos for a real product catalog.

Inter is served locally via Fontsource under the SIL Open Font License. Icons come from lucide-react under the ISC license. See the packages for copyright notices and license texts.