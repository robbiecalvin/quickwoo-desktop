<?php
/**
 * Plugin Name: Quick Edit
 * Description: High-performance bulk editing interface for WooCommerce products.
 * Version: 1.0.0
 * Author: QuickWoo by Robbie Calvin
 * Author URI: https://quickwoo.pro
 * Text Domain: quick-edit
 * Requires at least: 6.0
 * Requires PHP: 7.4
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

if ( ! defined( 'QUICK_CORE_VERSION' ) ) {
    require_once plugin_dir_path( __FILE__ ) . 'includes/quick-core/bootstrap.php';
}

define( 'QEDT_PLUGIN_VERSION', '1.0.0' );
define( 'QEDT_PLUGIN_FILE', __FILE__ );
define( 'QEDT_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'QEDT_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

require_once QEDT_PLUGIN_DIR . 'includes/helpers.php';
require_once QEDT_PLUGIN_DIR . 'includes/class-qe-activator.php';
require_once QEDT_PLUGIN_DIR . 'includes/class-qe-settings.php';
require_once QEDT_PLUGIN_DIR . 'includes/class-qe-logger.php';
require_once QEDT_PLUGIN_DIR . 'includes/class-qe-editor.php';
require_once QEDT_PLUGIN_DIR . 'includes/class-qe-bulk.php';
require_once QEDT_PLUGIN_DIR . 'includes/class-qe-ajax.php';
require_once QEDT_PLUGIN_DIR . 'includes/class-qe-admin.php';

register_activation_hook( QEDT_PLUGIN_FILE, array( 'QEDT_Activator', 'activate' ) );

add_action( 'plugins_loaded', 'qedt_bootstrap' );

function qedt_is_premium_active() {
    if ( function_exists( 'qwoo_has_active_license' ) ) {
        return (bool) qwoo_has_active_license( array( 'quick-edit' ) );
    }

    return false;
}

/**
 * Bootstrap the plugin.
 *
 * @return void
 */
function qedt_bootstrap() {
    add_action( 'admin_notices', 'qedt_render_activation_notice' );

    if ( ! qedt_is_woocommerce_active() ) {
        add_action( 'admin_notices', 'qedt_render_woocommerce_notice' );
        return;
    }

    QEDT_Settings::init();
    QEDT_Logger::init();
    QEDT_Editor::init();
    QEDT_Bulk::init();
    QEDT_Ajax::init();
    QEDT_Admin::init();
}

/**
 * Render missing WooCommerce admin notice.
 *
 * @return void
 */
function qedt_render_woocommerce_notice() {
    if ( ! current_user_can( 'activate_plugins' ) ) {
        return;
    }

    echo '<div class="notice notice-error"><p>' . esc_html__( 'Quick Edit requires WooCommerce to be installed and active.', 'quick-edit' ) . '</p></div>';
}

/**
 * Render activation result notice.
 *
 * @return void
 */
function qedt_render_activation_notice() {
    if ( ! current_user_can( 'activate_plugins' ) ) {
        return;
    }

    if ( ! get_transient( 'qedt_wc_missing_notice' ) ) {
        return;
    }

    delete_transient( 'qedt_wc_missing_notice' );

    echo '<div class="notice notice-error"><p>' . esc_html__( 'Quick Edit activation check failed: WooCommerce must be active. Plugin functionality is disabled until WooCommerce is active.', 'quick-edit' ) . '</p></div>';
}

add_action(
    'plugins_loaded',
    static function () {
        if (function_exists('qwoo_register_plugin')) {
            qwoo_register_plugin('quick-edit', array(
                'name' => 'Quick Woo Edit',
                'version' => QEDT_PLUGIN_VERSION,
                'file' => QEDT_PLUGIN_FILE,
                'features' => array('bulk-edit', 'woocommerce-editor'),
            ));
        }

        if (function_exists('qwoo_event')) {
            qwoo_event('plugin_booted', array('plugin' => 'quick-edit', 'version' => QEDT_PLUGIN_VERSION));
        }
    },
    20
);

if ( ! function_exists( 'qwoo_quick_edit_license_bootstrap' ) ) {
    function qwoo_quick_edit_license_bootstrap() {
        if ( ! is_admin() ) {
            return;
        }

        add_action( 'admin_menu', 'qwoo_quick_edit_license_menu' );
        add_action( 'admin_post_qwoo_quick_edit_activate_license', 'qwoo_quick_edit_license_handle_activate' );
        add_action( 'admin_post_qwoo_quick_edit_deactivate_license', 'qwoo_quick_edit_license_handle_deactivate' );
    }
    add_action( 'plugins_loaded', 'qwoo_quick_edit_license_bootstrap', 30 );

    function qwoo_quick_edit_license_option_key() {
        return 'qwoo_quick_edit_license';
    }

    function qwoo_quick_edit_license_product_scope() {
        return array( 'quick-edit' );
    }

    function qwoo_quick_edit_license_get_data() {
        $defaults = array(
            'license_key' => '',
            'license_status' => 'inactive',
            'license_message' => '',
        );

        $saved = get_option( qwoo_quick_edit_license_option_key(), array() );
        $saved = is_array( $saved ) ? $saved : array();

        return wp_parse_args( $saved, $defaults );
    }

    function qwoo_quick_edit_license_save_data( $data ) {
        $data = is_array( $data ) ? $data : array();

        $clean = array(
            'license_key' => sanitize_text_field( (string) ( $data['license_key'] ?? '' ) ),
            'license_status' => sanitize_key( (string) ( $data['license_status'] ?? 'inactive' ) ),
            'license_message' => sanitize_text_field( (string) ( $data['license_message'] ?? '' ) ),
        );

        update_option( qwoo_quick_edit_license_option_key(), $clean, false );
        return $clean;
    }

    function qwoo_quick_edit_license_menu() {
        add_options_page(
            'Ledit License',
            'Ledit License',
            'manage_options',
            'qwoo-quick-edit-license',
            'qwoo_quick_edit_license_render_page'
        );
    }

    function qwoo_quick_edit_license_render_page() {
        if ( ! current_user_can( 'manage_options' ) ) {
            return;
        }

        $data = qwoo_quick_edit_license_get_data();
        $license_key = sanitize_text_field( (string) ( $data['license_key'] ?? '' ) );

        if ( '' !== $license_key && function_exists( 'qlic_get_license_status_for_key_products' ) ) {
            $status = qlic_get_license_status_for_key_products( $license_key, qwoo_quick_edit_license_product_scope() );
            if ( is_array( $status ) ) {
                $data['license_status'] = sanitize_key( (string) ( $status['status'] ?? $data['license_status'] ) );
                $data['license_message'] = sanitize_text_field( (string) ( $status['message'] ?? $data['license_message'] ) );
                if ( ! empty( $status['valid'] ) && ! empty( $status['domain_active'] ) ) {
                    $data['license_status'] = 'active';
                }
                qwoo_quick_edit_license_save_data( $data );
            }
        }

        $notice = isset( $_GET['qwoo_license_notice'] ) ? sanitize_text_field( wp_unslash( $_GET['qwoo_license_notice'] ) ) : '';
        ?>
        <div class="wrap">
            <h1><?php echo esc_html__( 'Ledit License', 'quick-edit' ); ?></h1>
            <?php if ( '' !== $notice ) : ?>
                <div class="notice notice-info"><p><?php echo esc_html( $notice ); ?></p></div>
            <?php endif; ?>
            <p><?php echo esc_html( sprintf( __( 'Current status: %s', 'quick-edit' ), (string) ( $data['license_status'] ?? 'inactive' ) ) ); ?></p>
            <?php if ( ! empty( $data['license_message'] ) ) : ?>
                <p><?php echo esc_html( (string) $data['license_message'] ); ?></p>
            <?php endif; ?>

            <form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
                <input type="hidden" name="action" value="qwoo_quick_edit_activate_license" />
                <?php wp_nonce_field( 'qwoo_quick_edit_activate_license', 'qwoo_quick_edit_activate_license_nonce' ); ?>
                <p>
                    <input type="text" class="regular-text" name="license_key" value="<?php echo esc_attr( (string) ( $data['license_key'] ?? '' ) ); ?>" placeholder="XXXX-XXXX-XXXX-XXXX" />
                    <button type="submit" class="button button-primary"><?php echo esc_html__( 'Activate License', 'quick-edit' ); ?></button>
                </p>
            </form>

            <form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
                <input type="hidden" name="action" value="qwoo_quick_edit_deactivate_license" />
                <?php wp_nonce_field( 'qwoo_quick_edit_deactivate_license', 'qwoo_quick_edit_deactivate_license_nonce' ); ?>
                <p><button type="submit" class="button"><?php echo esc_html__( 'Deactivate License', 'quick-edit' ); ?></button></p>
            </form>
        </div>
        <?php
    }

    function qwoo_quick_edit_license_redirect( $message ) {
        $url = add_query_arg(
            array(
                'page' => 'qwoo-quick-edit-license',
                'qwoo_license_notice' => rawurlencode( (string) $message ),
            ),
            admin_url( 'options-general.php' )
        );

        wp_safe_redirect( $url );
        exit;
    }

    function qwoo_quick_edit_license_handle_activate() {
        if ( ! current_user_can( 'manage_options' ) ) {
            wp_die( esc_html__( 'Unauthorized request.', 'quick-edit' ) );
        }

        check_admin_referer( 'qwoo_quick_edit_activate_license', 'qwoo_quick_edit_activate_license_nonce' );

        $license_key = isset( $_POST['license_key'] ) ? sanitize_text_field( wp_unslash( $_POST['license_key'] ) ) : '';
        if ( '' === $license_key ) {
            qwoo_quick_edit_license_save_data(
                array(
                    'license_key' => '',
                    'license_status' => 'inactive',
                    'license_message' => 'License key is required.',
                )
            );
            qwoo_quick_edit_license_redirect( 'License key is required.' );
        }

        if ( ! function_exists( 'qlic_activate_license_key_for_products' ) ) {
            qwoo_quick_edit_license_save_data(
                array(
                    'license_key' => $license_key,
                    'license_status' => 'invalid',
                    'license_message' => 'Quick License plugin is required for activation.',
                )
            );
            qwoo_quick_edit_license_redirect( 'Quick License plugin is required for activation.' );
        }

        $result = qlic_activate_license_key_for_products( $license_key, qwoo_quick_edit_license_product_scope() );
        $data = array(
            'license_key' => $license_key,
            'license_status' => sanitize_key( (string) ( $result['status'] ?? 'invalid' ) ),
            'license_message' => sanitize_text_field( (string) ( $result['message'] ?? 'License validation failed.' ) ),
        );
        if ( ! empty( $result['valid'] ) ) {
            $data['license_status'] = 'active';
        }

        qwoo_quick_edit_license_save_data( $data );
        qwoo_quick_edit_license_redirect( (string) $data['license_message'] );
    }

    function qwoo_quick_edit_license_handle_deactivate() {
        if ( ! current_user_can( 'manage_options' ) ) {
            wp_die( esc_html__( 'Unauthorized request.', 'quick-edit' ) );
        }

        check_admin_referer( 'qwoo_quick_edit_deactivate_license', 'qwoo_quick_edit_deactivate_license_nonce' );

        $data = qwoo_quick_edit_license_get_data();
        $license_key = sanitize_text_field( (string) ( $data['license_key'] ?? '' ) );
        $message = 'License deactivated.';

        if ( '' !== $license_key && function_exists( 'qlic_deactivate_license_key_for_products' ) ) {
            $result = qlic_deactivate_license_key_for_products( $license_key, qwoo_quick_edit_license_product_scope() );
            if ( is_array( $result ) && ! empty( $result['message'] ) ) {
                $message = sanitize_text_field( (string) $result['message'] );
            }
        }

        qwoo_quick_edit_license_save_data(
            array(
                'license_key' => '',
                'license_status' => 'inactive',
                'license_message' => $message,
            )
        );

        qwoo_quick_edit_license_redirect( $message );
    }
}
