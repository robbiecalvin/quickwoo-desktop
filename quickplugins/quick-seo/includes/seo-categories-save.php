<?php

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}
function qseo_save_categories_ajax() {
    check_ajax_referer('qseo_save_categories_nonce', 'nonce');

    if (!current_user_can('manage_options')) {
        wp_send_json_error('Unauthorized');
    }

    $seo_data = (isset($_POST['seo_data']) && is_array($_POST['seo_data'])) ? $_POST['seo_data'] : array();
    if (empty($seo_data)) {
        wp_send_json_success('No SEO rows to save');
    }
    if (!qseo_is_premium_active() && count($seo_data) > 2) {
        wp_send_json_error('Free tier allows saving up to 2 rows per action. Upgrade for unlimited rows.');
    }

    foreach ($seo_data as $term_id => $fields) {
        $term_id = intval($term_id);
        foreach ($fields as $key => $value) {
            update_term_meta($term_id, '_quickseo_' . sanitize_key($key), sanitize_text_field($value));
        }
    }

    wp_send_json_success('Category SEO data saved.');
}
