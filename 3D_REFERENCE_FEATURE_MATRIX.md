# Public reference audit

Chrome opened [Realix3D](https://realix3d.aimazing.in/) using the normal public page. Visible controls establish UI presence only. The page still indicated loading during the first observation. No reference code, imagery or models were imported. [TilesView](https://tilesview.ai/) advertises panorama, catalog PDF, photo upload and web integration. Advertising is not a behavioral test.

|Area|Reference verification|Existing Forma|Implementation and acceptance|
|---|---|---|---|
|Static Blender preview and live geometry|Unverified|2D photo and 360|Load an independent GLB, orbit, take a customized static render|
|Rooms|Ten choices visible including kitchen and wardrobe|19 sample photos|Three new authored scenes with different geometry|
|Laminate targets, walls, floor, worktop|Target selectors visible, direct raycast unverified|Masked regions|Hit a specific primitive, exclude decor, update compatible mesh only|
|A/B, copy, swap, keep|[Public compare surface](https://realix3d.aimazing.in/) observed in Chrome. The room opens in split view with B active. A can be selected and kept.|2D snapshot comparison|Forma renders two material assignments through one WebGL camera. Verify the divider and independent edits directly on the canvas.|
|Surprise and reset|Controls visible|Reset and undo|Pick published products only and preserve locked surfaces|
|Full catalogue, code search|Browser and codes visible, search behavior unverified|Tenant search|Search actual published SKUs and select compatible products|
|Matte, satin, gloss, estimated relief|Controls and simulation disclaimer visible|2D finish metadata|Change roughness, clearcoat and bump with observed pixel differences|
|Selection and links|Selection and copy controls visible, persistence unverified|Device favorites and expiring 2D links|Restore versioned tenant configuration with revocable token|
|PDF, TXT, JSON|Unverified|PNG, JPG, product CSV|Export actual choices and capture without UI|
|Enquiry|Unverified|Tenant CRM|Store consented enquiry with project context under correct tenant|

