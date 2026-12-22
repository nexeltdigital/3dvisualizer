# Surface properties

Use the existing tenant-specific product identifier sku. Read the product thumbnail and base textures from its published catalog entry. Width and height use millimetres. Normal and roughness are optional data textures in linear space. Albedo uses sRGB. Assignments are stored by stable surface identifier. A missing assignment selects the authored default. Incompatible or missing products fall back to the GLB material.

Finish is a visual preset. Coat, roughness and relief are unitless overrides. Scale multiplies real sheet size. Angle uses degrees in UV space. Image-derived bump and gloss are approximations, not measured physical specifications. Appearance depends on lighting, UV quality and monitor calibration.

