<?php
/**
 * Plugin Name: Quick Schedule
 * Description: Appointment scheduling and fee handling for consultation workflows.
 * Version: 1.0.0
 * Author: QuickWoo by Robbie Calvin
 * Author URI: https://quickwoo.pro
 * Text Domain: quick-schedule
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

if ( ! defined( 'QUICK_CORE_VERSION' ) ) {
    require_once plugin_dir_path( __FILE__ ) . 'includes/quick-core/bootstrap.php';
}

if ( ! defined( 'QSCH_PLUGIN_VERSION' ) ) {
	define( 'QSCH_PLUGIN_VERSION', '1.0.0' );
}
if ( ! defined( 'QSCH_PLUGIN_FILE' ) ) {
	define( 'QSCH_PLUGIN_FILE', __FILE__ );
}
if ( ! defined( 'QSCH_PLUGIN_DIR' ) ) {
	define( 'QSCH_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
}
if ( ! defined( 'QSCH_PLUGIN_URL' ) ) {
	define( 'QSCH_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
}
if ( ! defined( 'QSCH_OPTION_SETTINGS' ) ) {
	define( 'QSCH_OPTION_SETTINGS', 'quick_woo_schedule_settings' );
}

function qsch_is_premium_active() {
	if ( function_exists( 'qwoo_has_active_license' ) ) {
		return (bool) qwoo_has_active_license( array( 'quick-schedule' ) );
	}

	return false;
}

require_once QSCH_PLUGIN_DIR . 'includes/class-qs-activator.php';
require_once QSCH_PLUGIN_DIR . 'includes/class-qs-admin.php';
require_once QSCH_PLUGIN_DIR . 'includes/class-qs-shortcode.php';
require_once QSCH_PLUGIN_DIR . 'includes/class-qs-ajax.php';

register_activation_hook( QSCH_PLUGIN_FILE, array( 'QSCH_Activator', 'activate' ) );

function qsch_init_plugin() {
	new QSCH_Admin();
	new QSCH_Shortcode();
	new QSCH_Ajax();
}
add_action( 'plugins_loaded', 'qsch_init_plugin' );

function qsch_handle_woocommerce_payment_sync( $order_id ) {
	if ( ! class_exists( 'WooCommerce' ) || ! function_exists( 'wc_get_order' ) ) {
		return;
	}

	$order = wc_get_order( $order_id );
	if ( ! $order ) {
		return;
	}

	global $wpdb;
	$schedule_table = $wpdb->prefix . 'quick_schedule_appointments';
	$has_quick_consult_payment = false;

	foreach ( $order->get_items() as $item ) {
		if ( ! is_object( $item ) || ! method_exists( $item, 'get_product_id' ) ) {
			continue;
		}

		$product_id = absint( $item->get_product_id() );
		if ( $product_id < 1 ) {
			continue;
		}

		$consultation_id = absint( get_post_meta( $product_id, '_qwoo_consultation_id', true ) );
		if ( $consultation_id < 1 ) {
			continue;
		}

		$has_quick_consult_payment = true;
		$wpdb->query(
			$wpdb->prepare(
				"UPDATE {$schedule_table} SET status = %s WHERE id = %d",
				'paid',
				$consultation_id
			)
		);
	}

	if ( ! $has_quick_consult_payment || 'completed' === $order->get_status() ) {
		return;
	}

	$auto_completed = $order->get_meta( '_qwoo_auto_completed' );
	if ( '1' === (string) $auto_completed ) {
		return;
	}

	$order->update_meta_data( '_qwoo_auto_completed', '1' );
	$order->save();
	$order->update_status( 'completed', __( 'Auto-completed after Quick Schedule payment confirmation.', 'quick-schedule' ), true );
}
add_action( 'woocommerce_payment_complete', 'qsch_handle_woocommerce_payment_sync', 20, 1 );
add_action( 'woocommerce_order_status_processing', 'qsch_handle_woocommerce_payment_sync', 20, 1 );
add_action( 'woocommerce_order_status_completed', 'qsch_handle_woocommerce_payment_sync', 20, 1 );

add_action(
	'plugins_loaded',
	static function () {
		if ( function_exists( 'qwoo_register_plugin' ) ) {
			qwoo_register_plugin(
				'quick-schedule',
				array(
					'name'     => 'Quick Woo Schedule',
					'version'  => QSCH_PLUGIN_VERSION,
					'file'     => QSCH_PLUGIN_FILE,
					'features' => array( 'appointments', 'fees', 'consultations' ),
				)
			);
		}
	},
	20
);

if ( ! function_exists( 'qwoo_quick_schedule_license_bootstrap' ) ) {
    function qwoo_quick_schedule_license_bootstrap() {
        if ( ! is_admin() ) {
            return;
        }

        add_action( 'admin_menu', 'qwoo_quick_schedule_license_menu' );
        add_action( 'admin_post_qwoo_quick_schedule_activate_license', 'qwoo_quick_schedule_license_handle_activate' );
        add_action( 'admin_post_qwoo_quick_schedule_deactivate_license', 'qwoo_quick_schedule_license_handle_deactivate' );
    }
    add_action( 'plugins_loaded', 'qwoo_quick_schedule_license_bootstrap', 30 );

    function qwoo_quick_schedule_license_option_key() {
        return 'qwoo_quick_schedule_license';
    }

    function qwoo_quick_schedule_license_product_scope() {
        return array( 'quick-schedule' );
    }

    function qwoo_quick_schedule_license_get_data() {
        $defaults = array(
            'license_key' => '',
            'license_status' => 'inactive',
            'license_message' => '',
        );

        $saved = get_option( qwoo_quick_schedule_license_option_key(), array() );
        $saved = is_array( $saved ) ? $saved : array();

        return wp_parse_args( $saved, $defaults );
    }

    function qwoo_quick_schedule_license_save_data( $data ) {
        $data = is_array( $data ) ? $data : array();

        $clean = array(
            'license_key' => sanitize_text_field( (string) ( $data['license_key'] ?? '' ) ),
            'license_status' => sanitize_key( (string) ( $data['license_status'] ?? 'inactive' ) ),
            'license_message' => sanitize_text_field( (string) ( $data['license_message'] ?? '' ) ),
        );

        update_option( qwoo_quick_schedule_license_option_key(), $clean, false );
        return $clean;
    }

    function qwoo_quick_schedule_license_menu() {
        add_options_page(
            'Lschedule License',
            'Lschedule License',
            'manage_options',
            'qwoo-quick-schedule-license',
            'qwoo_quick_schedule_license_render_page'
        );
    }

    function qwoo_quick_schedule_license_render_page() {
        if ( ! current_user_can( 'manage_options' ) ) {
            return;
        }

        $data = qwoo_quick_schedule_license_get_data();
        $license_key = sanitize_text_field( (string) ( $data['license_key'] ?? '' ) );

        if ( '' !== $license_key && function_exists( 'qlic_get_license_status_for_key_products' ) ) {
            $status = qlic_get_license_status_for_key_products( $license_key, qwoo_quick_schedule_license_product_scope() );
            if ( is_array( $status ) ) {
                $data['license_status'] = sanitize_key( (string) ( $status['status'] ?? $data['license_status'] ) );
                $data['license_message'] = sanitize_text_field( (string) ( $status['message'] ?? $data['license_message'] ) );
                if ( ! empty( $status['valid'] ) && ! empty( $status['domain_active'] ) ) {
                    $data['license_status'] = 'active';
                }
                qwoo_quick_schedule_license_save_data( $data );
            }
        }

        $notice = isset( $_GET['qwoo_license_notice'] ) ? sanitize_text_field( wp_unslash( $_GET['qwoo_license_notice'] ) ) : '';
        ?>
        <div class="wrap">
            <h1><?php echo esc_html__( 'Lschedule License', 'quick-schedule' ); ?></h1>
            <?php if ( '' !== $notice ) : ?>
                <div class="notice notice-info"><p><?php echo esc_html( $notice ); ?></p></div>
            <?php endif; ?>
            <p><?php echo esc_html( sprintf( __( 'Current status: %s', 'quick-schedule' ), (string) ( $data['license_status'] ?? 'inactive' ) ) ); ?></p>
            <?php if ( ! empty( $data['license_message'] ) ) : ?>
                <p><?php echo esc_html( (string) $data['license_message'] ); ?></p>
            <?php endif; ?>

            <form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
                <input type="hidden" name="action" value="qwoo_quick_schedule_activate_license" />
                <?php wp_nonce_field( 'qwoo_quick_schedule_activate_license', 'qwoo_quick_schedule_activate_license_nonce' ); ?>
                <p>
                    <input type="text" class="regular-text" name="license_key" value="<?php echo esc_attr( (string) ( $data['license_key'] ?? '' ) ); ?>" placeholder="XXXX-XXXX-XXXX-XXXX" />
                    <button type="submit" class="button button-primary"><?php echo esc_html__( 'Activate License', 'quick-schedule' ); ?></button>
                </p>
            </form>

            <form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
                <input type="hidden" name="action" value="qwoo_quick_schedule_deactivate_license" />
                <?php wp_nonce_field( 'qwoo_quick_schedule_deactivate_license', 'qwoo_quick_schedule_deactivate_license_nonce' ); ?>
                <p><button type="submit" class="button"><?php echo esc_html__( 'Deactivate License', 'quick-schedule' ); ?></button></p>
            </form>
        </div>
        <?php
    }

    function qwoo_quick_schedule_license_redirect( $message ) {
        $url = add_query_arg(
            array(
                'page' => 'qwoo-quick-schedule-license',
                'qwoo_license_notice' => rawurlencode( (string) $message ),
            ),
            admin_url( 'options-general.php' )
        );

        wp_safe_redirect( $url );
        exit;
    }

    function qwoo_quick_schedule_license_handle_activate() {
        if ( ! current_user_can( 'manage_options' ) ) {
            wp_die( esc_html__( 'Unauthorized request.', 'quick-schedule' ) );
        }

        check_admin_referer( 'qwoo_quick_schedule_activate_license', 'qwoo_quick_schedule_activate_license_nonce' );

        $license_key = isset( $_POST['license_key'] ) ? sanitize_text_field( wp_unslash( $_POST['license_key'] ) ) : '';
        if ( '' === $license_key ) {
            qwoo_quick_schedule_license_save_data(
                array(
                    'license_key' => '',
                    'license_status' => 'inactive',
                    'license_message' => 'License key is required.',
                )
            );
            qwoo_quick_schedule_license_redirect( 'License key is required.' );
        }

        if ( ! function_exists( 'qlic_activate_license_key_for_products' ) ) {
            qwoo_quick_schedule_license_save_data(
                array(
                    'license_key' => $license_key,
                    'license_status' => 'invalid',
                    'license_message' => 'Quick License plugin is required for activation.',
                )
            );
            qwoo_quick_schedule_license_redirect( 'Quick License plugin is required for activation.' );
        }

        $result = qlic_activate_license_key_for_products( $license_key, qwoo_quick_schedule_license_product_scope() );
        $data = array(
            'license_key' => $license_key,
            'license_status' => sanitize_key( (string) ( $result['status'] ?? 'invalid' ) ),
            'license_message' => sanitize_text_field( (string) ( $result['message'] ?? 'License validation failed.' ) ),
        );
        if ( ! empty( $result['valid'] ) ) {
            $data['license_status'] = 'active';
        }

        qwoo_quick_schedule_license_save_data( $data );
        qwoo_quick_schedule_license_redirect( (string) $data['license_message'] );
    }

    function qwoo_quick_schedule_license_handle_deactivate() {
        if ( ! current_user_can( 'manage_options' ) ) {
            wp_die( esc_html__( 'Unauthorized request.', 'quick-schedule' ) );
        }

        check_admin_referer( 'qwoo_quick_schedule_deactivate_license', 'qwoo_quick_schedule_deactivate_license_nonce' );

        $data = qwoo_quick_schedule_license_get_data();
        $license_key = sanitize_text_field( (string) ( $data['license_key'] ?? '' ) );
        $message = 'License deactivated.';

        if ( '' !== $license_key && function_exists( 'qlic_deactivate_license_key_for_products' ) ) {
            $result = qlic_deactivate_license_key_for_products( $license_key, qwoo_quick_schedule_license_product_scope() );
            if ( is_array( $result ) && ! empty( $result['message'] ) ) {
                $message = sanitize_text_field( (string) $result['message'] );
            }
        }

        qwoo_quick_schedule_license_save_data(
            array(
                'license_key' => '',
                'license_status' => 'inactive',
                'license_message' => $message,
            )
        );

        qwoo_quick_schedule_license_redirect( $message );
    }
}
