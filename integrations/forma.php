<?php
/**
 * Plugin Name: Forma Room Studio
 * Description: Adds the [forma_room] shortcode and a visualizer for products with SKUs.
 * Version: 1.0.0
 */
defined('ABSPATH') || exit;
function forma_room_frame($attr = []) {
    if (!defined('FORMA_STUDIO_URL')) return '';
    $a = shortcode_atts(['product' => '', 'room' => 'living-room'], $attr);
    $src = add_query_arg(array_map('rawurlencode', $a), trailingslashit(FORMA_STUDIO_URL) . 'embed/visualizer');
    return '<iframe title="Room visualizer" loading="lazy" style="border:0;width:100%;height:85vh" allowfullscreen src="' . esc_url($src) . '"></iframe>';
}
add_shortcode('forma_room', 'forma_room_frame');
add_action('woocommerce_after_single_product_summary', function () {
    global $product;
    if ($product && $product->get_sku()) {
        echo forma_room_frame(['product' => $product->get_sku()]);
    }
}, 15);