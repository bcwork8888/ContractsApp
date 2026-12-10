let currentUser = null;
let currentActiveView = 'login';
let currentFolderId = null;
let currentFolder = null;

function parseNumericPrice(val) {
    if (val === null || val === undefined) return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    const cleaned = String(val).trim().replace(/^\$/, '').replace(/,/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
}

function isNoteUncontracted(note) {
    if (!note) return false;
    return note.uncontract === true || note.uncontract === 'true' || note.uncontract === 1 || note.uncontract === '1';
}

function canCurrentUserViewContractPayment(folder) {
    const role = (typeof sessionStorage !== 'undefined') ? sessionStorage.getItem('role') : null;
    if (role !== 'crew') return true;
    const target = folder || currentFolder;
    return Boolean(target && target.crewsViewContractPayment);
}

const ORIGINAL_FETCH = window.fetch;
// Resolves the remote Node server address. Change this URL to your deployed server hostname when publishing to the App Store!
const API_BASE_URL = (typeof window !== 'undefined' && (window.location.origin.startsWith('capacitor://') || window.location.origin.startsWith('file://') || !window.location.origin.startsWith('http')))
    ? 'http://localhost:8888' // Default local node server fallback
    : '';

window.fetch = function(input, init) {
    if (typeof input === 'string' && input.startsWith('/api/')) {
        input = API_BASE_URL + input;
    }
    return ORIGINAL_FETCH(input, init);
};

// --- Global Button Double-Submission / In-Progress Guard ---
let lastClickedButton = null;

if (typeof document !== 'undefined') {
    document.addEventListener('click', function(e) {
        const btn = e.target.closest('button, input[type="submit"], input[type="button"], .btn');
        if (btn) {
            // Prevent second click if button is disabled, busy, or submitting
            if (btn.disabled || btn.getAttribute('data-submitting') === 'true' || btn.classList.contains('btn-busy') || btn.getAttribute('data-sibling-disabled') === 'true') {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
                return false;
            }
            lastClickedButton = btn;
        }
    }, true); // capturing phase: runs before target inline onclick!
}

async function withButtonLock(triggerEl, actionFn) {
    let btn = null;
    if (triggerEl) {
        if (triggerEl instanceof Element) {
            btn = triggerEl.closest('button, input[type="submit"], input[type="button"], .btn');
        } else if (triggerEl.target && triggerEl.target.closest) {
            btn = triggerEl.target.closest('button, input[type="submit"], input[type="button"], .btn');
        }
    }
    if (!btn && typeof document !== 'undefined') {
        btn = lastClickedButton || (document.activeElement && (document.activeElement.tagName === 'BUTTON' || document.activeElement.type === 'submit') ? document.activeElement : null);
    }

    if (btn) {
        if (btn.disabled || btn.getAttribute('data-submitting') === 'true' || btn.classList.contains('btn-busy')) {
            console.warn('[ButtonGuard] Second apply prevented while call in progress');
            return;
        }
        btn.setAttribute('data-submitting', 'true');
        btn.disabled = true;
        btn.classList.add('btn-busy');
    }

    // Disable sibling action buttons in the same container to avoid race conditions
    let siblingButtons = [];
    if (btn && btn.parentElement) {
        siblingButtons = Array.from(btn.parentElement.querySelectorAll('button, input[type="submit"]')).filter(b => b !== btn && !b.disabled);
        siblingButtons.forEach(b => {
            b.setAttribute('data-sibling-disabled', 'true');
            b.disabled = true;
        });
    }

    try {
        return await actionFn();
    } finally {
        if (btn) {
            btn.removeAttribute('data-submitting');
            btn.disabled = false;
            btn.classList.remove('btn-busy');
        }
        if (siblingButtons && siblingButtons.length > 0) {
            siblingButtons.forEach(b => {
                if (b.getAttribute('data-sibling-disabled') === 'true') {
                    b.removeAttribute('data-sibling-disabled');
                    b.disabled = false;
                }
            });
        }
    }
}

const TRANSLATIONS = {
  "zh": {
    "login": "登录",
    "help": "? 帮助",
    "status_flow_help_btn": "? 状态与付款流程",
    "back": "← 返回",
    "username": "用户名",
    "username_or_email": "用户名或电子邮箱",
    "password": "密码",
    "signup": "注册",
    "create_account": "创建账户",
    "choose_username": "选择用户名",
    "choose_password": "选择密码",
    "full_name": "姓名",
    "company_name": "公司名称",
    "role": "角色：",
    "role_signup_tooltip": "如果您是公司的第一位/唯一成员，请将自己添加为管理员 (Admin) 角色。",
    "company_id": "公司 ID",
    "enter_company_id": "公司 ID (例如 CID-XXXXXX)",
    "ask_admin_for_company_id": "请向管理员索取公司ID。",
    "create_new_company_option": "创建新公司 (首位管理员)",
    "join_as_second_admin": "加入已有公司 (次要管理员)",
    "company_id_required": "请输入公司 ID！",
    "company_name_required": "请输入公司名称！",
    "admin_signup_success_prefix": "账户创建成功！您的公司 ID 为：",
    "your_company_id_is": "您的公司 ID 是：",
    "share_company_id_instruction": "请将此公司 ID 提供给加入本公司的经理、员工或其他管理员。",
    "copy_company_id": "复制公司 ID",
    "company_id_copied": "公司 ID 已复制到剪贴板！",
    "email_placeholder_required": "电子邮箱 * (必填)",
    "email_placeholder_admin": "电子邮箱 * (必填)",
    "email_placeholder_optional": "电子邮箱 * (必填)",
    "cell_phone_optional": "手机号码 (选填)",
    "cellphone_placeholder_crew": "手机号码 (选填)",
    "contact_hint_all": "注册账号必须填写电子邮箱（用于接收密码重置邮件），手机号码为选填。",
    "contact_hint_admin": "注册账号必须填写电子邮箱（用于接收密码重置邮件），手机号码为选填。",
    "contact_hint_crew": "注册账号必须填写电子邮箱（用于接收密码重置邮件），手机号码为选填。",
    "email_required": "请填写电子邮箱！",
    "email_required_admin": "请填写电子邮箱！",
    "contact_required_manager_crew": "请填写电子邮箱！",
    "reset_password": "重置密码",
    "enter_username_to_reset": "输入您的用户名或电子邮箱以重置密码：",
    "enter_username": "请输入您的用户名或电子邮箱",
    "submit": "提交",
    "set_new_password": "设置新密码",
    "new_password": "新密码",
    "confirm_new_password": "确认新密码",
    "save_new_password": "保存新密码",
    "reset_password_for": "重置密码用户",
    "reset_link_sent": "密码重置链接已发送至该账户绑定的电子邮箱：",
    "email_simulated_notice": "邮件服务当前处于模拟模式（生产环境未配置 RESEND_API_KEY）：",
    "direct_reset_link": "直接重置密码链接：",
    "contact_admin_for_reset": "请联系您所在公司的管理员以重置密码：",
    "no_email_listed": "未列出邮箱",
    "contact_company_admin": "请联系您所在公司的管理员。",
    "password_reset_success": "密码重置成功！请使用新密码登录。",
    "manager": "经理",
    "admin": "管理员",
    "crew": "员工 (Crew)",
    "super_admin": "超级管理员",
    "create_account_btn": "创建账户",
    "back_to_login": "返回登录",
    "welcome": "欢迎",
    "my_projects": "我的项目",
    "add_project": "+ 新增项目",
    "create_new_project": "新建项目",
    "project_name": "项目名称 *:",
    "working_address": "工作地址 *:",
    "customer_name": "客户姓名 *:",
    "customer_phone": "客户电话 *:",
    "customer_billing_address": "客户账单地址 *:",
    "same_as_working": "同工作地址",
    "customer_email_optional": "客户邮箱 (选填):",
    "enter_project_name": "输入项目名称...",
    "enter_working_address": "输入工作地址...",
    "enter_customer_name": "输入客户姓名...",
    "enter_customer_phone": "输入客户电话...",
    "enter_customer_billing": "输入客户账单地址...",
    "enter_customer_email": "输入客户邮箱...",
    "save_project": "保存项目",
    "cancel": "取消",
    "edit_project": "编辑项目",
    "edit_project_info": "编辑项目信息",
    "update_project": "更新项目",
    "project_console": "项目控制台",
    "back_to_dashboard": "← 返回仪表盘",
    "back_to_projects": "← 返回项目列表",
    "project_status": "项目状态:",
    "draft": "草稿 (Draft)",
    "in_progress": "进行中 (In-Porgress)",
    "sent_to_client": "已发送给客户 (Sent to Client)",
    "signed": "已签署 (Signed)",
    "signed_unpaid": "已签署未付款 (Signed_Unpaid)",
    "terminated": "已终止 (Terminated)",
    "remaining_balance_status": "剩余余额 (Remaining Balance)",
    "done": "已完成 (Done)",
    "edit_project_info_btn": "编辑项目信息",
    "contracts": "合同",
    "notes": "备注",
    "reply": "回复",
    "replies": "回复",
    "write_a_reply": "写下回复...",
    "send": "发送",
    "reply_cannot_be_empty": "回复内容不能为空",
    "failed_to_submit_reply": "提交回复失败",
    "add_contract_btn": "+ 新增合同",
    "add_change_order_btn": "+ 新增变更单",
    "uncontract_notes": "非合同备注 (Uncontract Notes)",
    "draft_contract": "草稿合同 (Draft Contract)",
    "signed_contract": "已签合同 (Signed Contract)",
    "change_order": "变更单 (Change Order)",
    "void_contract": "无效合同 (Void Contract)",
    "crews_can_view_contract_payment": "施工队可查看合同和付款",
    "terminated_notes": "终止文件 (Termination Doc)",
    "termination_doc": "终止文件 (Termination Doc)",
    "add_termination_document": "添加项目终止文件",
    "termination_modal_desc": "请输入终止原因、绘制签名并选择日期和时间。",
    "termination_reason": "终止详情 / 原因 *:",
    "date_time": "日期与时间 *:",
    "terminate_project": "确认终止项目",
    "contract_date": "合同日期:",
    "expiration_date": "失效日期:",
    "next_preview_change_order": "下一步: 预览变更单",
    "add_note_btn": "+ 新增备注",
    "payments": "付款记录 (Payments)",
    "deposit_paid_full": "已付定金全款 (Deposit Paid Full)",
    "payment_status": "付款状态:",
    "remaining_balance": "剩余余额:",
    "na": "N/A",
    "unpaid": "未付款 (Unpaid)",
    "deposit_paid": "定金已付 (Deposit Paid)",
    "paid_in_full": "全额已付 (Paid in Full)",
    "total_payments_recorded": "已记录付款总计",
    "add_payment_btn": "+ 记录付款",
    "add_new_payment": "记录新付款",
    "payment_amount": "金额 ($) *:",
    "payment_date": "日期 *:",
    "payment_method": "付款方式 *:",
    "payment_notes": "备注 (选填):",
    "save_payment": "保存付款",
    "upload_receipts": "上传收据 (图片/PDF):",
    "cash": "现金 (Cash)",
    "credit_card": "信用卡 (Credit Card)",
    "check": "支票 (Check)",
    "zelle": "Zelle",
    "bank_transfer": "银行转账 (Bank Transfer)",
    "no_payments": "暂无付款记录",
    "add_new_note": "新增备注",
    "upload_attachments": "上传照片/视频 (照片最大5MB，视频最长1分钟/高级版7分钟，单条备注最多2个附件，项目最多20个附件):",
    "premium_membership": "高级会员",
    "confirm_premium_upgrade": "是否确认每月支付 $4.99 升级为高级会员？",
    "premium_upgrade_success": "成功升级为高级会员！",
    "save_note": "保存备注",
    "create_new_contract": "新建合同",
    "seller_name": "销售员姓名 *:",
    "customer_email": "客户邮箱 *:",
    "price": "价格 *:",
    "contract_date": "合同日期 *:",
    "preview_contract_items": "预览合同款项",
    "next_preview_contract": "下一步: 预览合同",
    "preview_contract_items_title": "预览合同款项",
    "preview_contract_items_desc": "检查并编辑从备注中获取的明细项目。总价将动态更新。",
    "item_description": "项目描述",
    "item_price_usd": "项目价格 ($)",
    "total_price": "总价 ($):",
    "confirm_apply": "确认并应用",
    "contract_preview": "合同预览",
    "confirm": "确认",
    "signature_finalize": "签字并归档",
    "signature_method": "签名方式:",
    "draw_signature": "现在绘制签名",
    "sign_later": "稍后通过邮件链接签署",
    "draw_signature_here": "在此处绘制签名:",
    "clear": "清除",
    "client_email_sig": "用于接收签名链接的客户邮箱:",
    "save_contract": "保存合同",
    "admin_console": "管理员控制台",
    "pending_approvals": "待审批用户",
    "company_projects": "公司项目",
    "company_info_tab": "公司信息",
    "pending_approvals_header": "待审批用户列表",
    "all_projects": "所有项目",
    "company_branding_info": "公司品牌信息",
    "back_to_admin_console": "← 返回管理员控制台",
    "company_official_name": "公司官方名称:",
    "company_logo_image": "公司 Logo 图片:",
    "company_name_card": "名片 / 地址 / 联系信息 (支持 HTML):",
    "save_branding_info": "保存品牌信息",
    "super_admin_console": "超级管理员控制台",
    "all_users": "所有用户",
    "all_customers": "所有客户",
    "users_list": "用户列表",
    "registered_customers": "已注册客户列表",
    "assign_crew_members": "指派员工",
    "select_project": "选择项目:",
    "select_crews": "选择员工:",
    "save_assignments": "保存指派",
    "log_out": "退出登录",
    "tab_projects": "项目 (Projects)",
    "tab_company_info": "公司信息 (Company Info)",
    "tab_people": "员工名单 (People)",
    "company_employees": "公司员工列表",
    "email": "电子邮箱",
    "cell_phone": "手机号码",
    "status": "状态",
    "actions": "操作",
    "active": "正常",
    "inactive": "已停用",
    "deactive": "已停用",
    "deactivated": "已禁用",
    "activate": "启用",
    "deactivate": "禁用",
    "pending_approval": "待审批",
    "approve": "批准",
    "deny": "拒绝",
    "cannot_deactivate_self": "您不能禁用自己的管理员账户",
    "cannot_change_own_role": "您不能修改自己的角色",
    "confirm_change_role": "确定要更改该用户的角色吗？",
    "confirm_deactivate_user": "确定要禁用该员工账户吗？禁用后该员工将无法登录。",
    "confirm_activate_user": "确定要重新启用该员工账户吗？",
    "confirm_reset_user_password": "确定要向该用户发送密码重置邮件吗？",
    "reset_email_sent_success": "密码重置邮件已发送！",
    "temp_password_assigned": "密码重置邮件已发送！",
    "note_content": "备注内容 *:",
    "item_price_optional": "项目价格 (选填):",
    "step1_review_add_notes": "审核与添加备注",
    "step2_contract_details": "合同详情",
    "step1_desc": "在进入合同详情之前，请审核现有备注或添加带单价的新备注。",
    "step1_notes_instruction": "所有未标记为非合同的备注将作为明细项包含在合同中。",
    "notes_summary": "合同包含的备注数：",
    "estimated_contract_price": "预计合同金额：",
    "project_notes": "项目备注",
    "next_step": "下一步：合同详情 →",
    "back_to_notes": "← 返回备注",
    "included_in_contract": "已计入合同",
    "uncontracted_badge": "非合同项",
    "exclude_from_contract": "设为非合同项",
    "include_in_contract": "设为合同项",
    "no_notes_for_project": "该项目暂无备注。您可以在左侧添加第一条备注！",
    "no_data": "暂无数据"
  },
  "en": {
    "login": "Login",
    "help": "? Help",
    "status_flow_help_btn": "? Status & Payment Flow",
    "back": "← Back",
    "username": "Username",
    "username_or_email": "Username or Email",
    "password": "Password",
    "signup": "Sign Up",
    "create_account": "Create Account",
    "choose_username": "Choose Username",
    "choose_password": "Choose Password",
    "full_name": "Full Name",
    "company_name": "Company Name",
    "role": "Role:",
    "role_signup_tooltip": "If you're the first/only member for the company, please add yourself as Admin role.",
    "company_id": "Company ID",
    "enter_company_id": "Company ID (e.g. CID-XXXXXX)",
    "ask_admin_for_company_id": "Please ask the admin for company ID.",
    "create_new_company_option": "Create New Company (First Admin)",
    "join_as_second_admin": "Join Existing Company (Second Admin)",
    "company_id_required": "Please enter the Company ID!",
    "company_name_required": "Please enter Company Name!",
    "admin_signup_success_prefix": "Account created successfully! Your Company ID is: ",
    "your_company_id_is": "Your Company ID is: ",
    "share_company_id_instruction": "Share this Company ID with Managers, Crew members, or other Admins to join your company.",
    "copy_company_id": "Copy Company ID",
    "company_id_copied": "Company ID copied to clipboard!",
    "email_placeholder_required": "Email Address * (Required)",
    "email_placeholder_admin": "Email Address * (Required)",
    "email_placeholder_optional": "Email Address * (Required)",
    "cell_phone_optional": "Cell Phone (Optional)",
    "cellphone_placeholder_crew": "Cell Phone (Optional)",
    "contact_hint_all": "Email address is required to sign up and receive password reset emails. Cell phone is optional.",
    "contact_hint_admin": "Email address is required to sign up and receive password reset emails. Cell phone is optional.",
    "contact_hint_crew": "Email address is required to sign up and receive password reset emails. Cell phone is optional.",
    "email_required": "Email is required for registration.",
    "email_required_admin": "Email is required for registration.",
    "contact_required_manager_crew": "Email is required for registration.",
    "reset_password": "Reset Password",
    "enter_username_to_reset": "Enter your username or email to reset password:",
    "enter_username": "Please enter your username or email",
    "submit": "Submit",
    "set_new_password": "Set New Password",
    "new_password": "New Password",
    "confirm_new_password": "Confirm New Password",
    "save_new_password": "Save New Password",
    "reset_password_for": "Reset password for",
    "reset_link_sent": "A password reset link has been sent to your email:",
    "email_simulated_notice": "Email delivery is currently in simulation mode (RESEND_API_KEY is not set in Vercel):",
    "direct_reset_link": "Direct Password Reset Link:",
    "contact_admin_for_reset": "Please contact your company administrator to reset your password:",
    "no_email_listed": "No email listed",
    "contact_company_admin": "Please contact your company administrator.",
    "password_reset_success": "Password reset successfully! Please login with your new password.",
    "manager": "Manager",
    "admin": "Admin",
    "crew": "Crew",
    "super_admin": "Super Admin",
    "create_account_btn": "Register",
    "back_to_login": "Back to Login",
    "welcome": "Welcome",
    "my_projects": "My Projects",
    "add_project": "+ Add Project",
    "create_new_project": "Create New Project",
    "project_name": "Project Name *:",
    "working_address": "Working Address *:",
    "customer_name": "Customer Name *:",
    "customer_phone": "Customer Phone Number *:",
    "customer_billing_address": "Customer Billing Address *:",
    "same_as_working": "Same as working address",
    "customer_email_optional": "Customer Email (optional):",
    "enter_project_name": "Enter project name...",
    "enter_working_address": "Enter working address...",
    "enter_customer_name": "Enter customer name...",
    "enter_customer_phone": "Enter customer phone...",
    "enter_customer_billing": "Enter customer billing address...",
    "enter_customer_email": "Enter customer email...",
    "save_project": "Save Project",
    "cancel": "Cancel",
    "edit_project": "Edit Project",
    "edit_project_info": "Edit Project Info",
    "update_project": "Update Project",
    "project_console": "Project Console",
    "back_to_dashboard": "← Back to Dashboard",
    "back_to_projects": "← Back to Projects",
    "project_status": "Project Status:",
    "draft": "Draft",
    "in_progress": "In-Porgress",
    "sent_to_client": "Sent to Client",
    "signed": "Signed",
    "signed_unpaid": "Signed_Unpaid",
    "terminated": "Terminated",
    "remaining_balance_status": "Remaining Balance",
    "done": "Done",
    "edit_project_info_btn": "Edit Project Info",
    "contracts": "Contracts",
    "notes": "Notes",
    "reply": "Reply",
    "replies": "Replies",
    "write_a_reply": "Write a reply...",
    "send": "Send",
    "reply_cannot_be_empty": "Reply cannot be empty",
    "failed_to_submit_reply": "Failed to submit reply",
    "add_contract_btn": "+ Add Contract",
    "add_change_order_btn": "+ Add Change Order",
    "uncontract_notes": "Uncontract Notes",
    "draft_contract": "Draft Contract",
    "signed_contract": "Signed Contract",
    "change_order": "Change Order",
    "void_contract": "Void Contract",
    "crews_can_view_contract_payment": "Crews can view contract and payment",
    "terminated_notes": "Termination Doc",
    "termination_doc": "Termination Doc",
    "add_termination_document": "Add Termination Document",
    "termination_modal_desc": "Please enter the termination details / reason, draw your signature, and select date & time.",
    "termination_reason": "Termination Details / Reason *:",
    "date_time": "Date & Time *:",
    "terminate_project": "Terminate Project",
    "contract_date": "Contract Date:",
    "expiration_date": "Expiration Date:",
    "next_preview_change_order": "Next: Preview Change Order",
    "add_note_btn": "+ Add Note",
    "payments": "Payments",
    "deposit_paid_full": "Deposit Paid Full",
    "payment_status": "Payment Status:",
    "remaining_balance": "Remaining Balance:",
    "na": "N/A",
    "unpaid": "Unpaid",
    "deposit_paid": "Deposit Paid",
    "paid_in_full": "Paid in Full",
    "total_payments_recorded": "Total Payments Recorded",
    "add_payment_btn": "+ Add Payment",
    "add_new_payment": "Record New Payment",
    "payment_amount": "Amount ($) *:",
    "payment_date": "Date *:",
    "payment_method": "Method *:",
    "payment_notes": "Notes (Optional):",
    "save_payment": "Save Payment",
    "upload_receipts": "Upload Receipt (Photo/PDF):",
    "cash": "Cash",
    "credit_card": "Credit Card",
    "check": "Check",
    "zelle": "Zelle",
    "bank_transfer": "Bank Transfer",
    "no_payments": "No payments recorded for this project.",
    "add_new_note": "Add New Note",
    "note_content": "Note content *:",
    "item_price_optional": "Item Price (optional):",
    "upload_attachments": "Upload Photos/Videos (Photos max 5MB, Videos max 1min/7mins premium, Max 2 attachments per note, 20 per project):",
    "premium_membership": "Premium Membership",
    "confirm_premium_upgrade": "Confirm payment of $4.99/month to upgrade to Premium?",
    "premium_upgrade_success": "Successfully upgraded to Premium membership!",
    "save_note": "Save Note",
    "create_new_contract": "Create New Contract",
    "seller_name": "Seller Name *:",
    "customer_email": "Customer Email *:",
    "price": "Price *:",
    "contract_date": "Contract Date *:",
    "preview_contract_items": "Preview Contract Items",
    "next_preview_contract": "Next: Preview Contract",
    "preview_contract_items_title": "Preview Contract Items",
    "preview_contract_items_desc": "Review and edit the line items fetched from notes. The total price will update dynamically.",
    "item_description": "Item Description",
    "item_price_usd": "Item Price ($)",
    "total_price": "Total Price ($):",
    "confirm_apply": "Confirm & Apply",
    "contract_preview": "Contract Preview",
    "confirm": "Confirm",
    "signature_finalize": "Signature & Finalize",
    "signature_method": "Signature Method:",
    "draw_signature": "Draw signature now",
    "sign_later": "Sign later with email link",
    "draw_signature_here": "Draw Signature Here:",
    "clear": "Clear",
    "client_email_sig": "Client Email for Signature Link:",
    "save_contract": "Save Contract",
    "admin_console": "Admin Console",
    "pending_approvals": "Pending User Approvals",
    "company_projects": "Company Projects",
    "company_info_tab": "Company Info",
    "pending_approvals_header": "Pending User Approvals",
    "all_projects": "All Projects",
    "company_branding_info": "Company Branding Info",
    "back_to_admin_console": "← Back to Admin Console",
    "company_official_name": "Company Official Name:",
    "company_logo_image": "Company Logo Image:",
    "company_name_card": "Name Card / Address / Contact Info (HTML supported):",
    "save_branding_info": "Save Branding Info",
    "super_admin_console": "Super Admin Console",
    "all_users": "All Users",
    "all_customers": "All Customers",
    "users_list": "Users List",
    "registered_customers": "Registered Customers",
    "assign_crew_members": "Assign Crew Members",
    "select_project": "Select Project:",
    "select_crews": "Select Crews:",
    "save_assignments": "Save Assignments",
    "log_out": "Log out",
    "tab_projects": "Projects",
    "tab_company_info": "Company Info",
    "tab_people": "People",
    "company_employees": "Company Employees",
    "email": "Email",
    "cell_phone": "Cell Phone",
    "status": "Status",
    "actions": "Actions",
    "active": "Active",
    "inactive": "Inactive",
    "deactive": "Deactive",
    "deactivated": "Deactivated",
    "activate": "Activate",
    "deactivate": "Deactivate",
    "pending_approval": "Pending Approval",
    "approve": "Approve",
    "deny": "Deny",
    "cannot_deactivate_self": "You cannot deactivate your own admin account",
    "cannot_change_own_role": "You cannot change your own role",
    "confirm_change_role": "Are you sure you want to change this user's role?",
    "confirm_deactivate_user": "Are you sure you want to deactivate this user? They will not be able to log in.",
    "confirm_activate_user": "Are you sure you want to activate this user?",
    "confirm_reset_user_password": "Are you sure you want to send a password reset email to this user?",
    "reset_email_sent_success": "Password reset email sent successfully!",
    "temp_password_assigned": "Password reset email sent successfully!",
    "step1_review_add_notes": "Review & Add Notes",
    "step2_contract_details": "Contract Details",
    "step1_desc": "Review existing notes or add new notes with line item prices before proceeding to contract details.",
    "step1_notes_instruction": "All non-uncontracted notes will be included as line items in the contract.",
    "notes_summary": "Notes Included in Contract:",
    "estimated_contract_price": "Estimated Contract Price:",
    "project_notes": "Project Notes",
    "next_step": "Next: Contract Details →",
    "back_to_notes": "← Back",
    "included_in_contract": "Included in Contract",
    "uncontracted_badge": "Uncontracted",
    "exclude_from_contract": "Exclude from Contract",
    "include_in_contract": "Include in Contract",
    "no_notes_for_project": "No notes found for this project. You can add one using the form on the left!",
    "no_data": "No data found"
  },
  "es": {
    "login": "Iniciar Sesión",
    "help": "? Ayuda",
    "status_flow_help_btn": "? Flujo de Estado y Pago",
    "back": "← Volver",
    "username": "Usuario",
    "username_or_email": "Usuario o Correo Electrónico",
    "password": "Contraseña",
    "signup": "Registrarse",
    "create_account": "Crear Cuenta",
    "choose_username": "Elegir Usuario",
    "choose_password": "Elegir Contraseña",
    "full_name": "Nombre Completo",
    "company_name": "Nombre de la Empresa",
    "role": "Rol:",
    "role_signup_tooltip": "Si usted es el primer/único miembro de la empresa, regístrese como Administrador.",
    "company_id": "ID de la Empresa",
    "enter_company_id": "ID de la Empresa (ej. CID-XXXXXX)",
    "ask_admin_for_company_id": "Por favor solicite el ID de la empresa al administrador.",
    "create_new_company_option": "Crear Nueva Empresa (Primer Admin)",
    "join_as_second_admin": "Unirse a Empresa Existente (Segundo Admin)",
    "company_id_required": "¡Por favor ingrese el ID de la empresa!",
    "company_name_required": "¡Por favor ingrese el nombre de la empresa!",
    "admin_signup_success_prefix": "¡Cuenta creada con éxito! El ID de su empresa es: ",
    "your_company_id_is": "El ID de su empresa es: ",
    "share_company_id_instruction": "Comparta este ID de Empresa con Gerentes, Personal u otros Admins para unirse a su empresa.",
    "copy_company_id": "Copiar ID de Empresa",
    "company_id_copied": "¡ID de Empresa copiado al portapapeles!",
    "email_placeholder_required": "Correo Electrónico * (Obligatorio)",
    "email_placeholder_admin": "Correo Electrónico * (Obligatorio)",
    "email_placeholder_optional": "Correo Electrónico * (Obligatorio)",
    "cell_phone_optional": "Teléfono Móvil (Opcional)",
    "cellphone_placeholder_crew": "Teléfono Móvil (Opcional)",
    "contact_hint_all": "El correo electrónico es obligatorio para registrarse y restablecer la contraseña. El teléfono móvil es opcional.",
    "contact_hint_admin": "El correo electrónico es obligatorio para registrarse y restablecer la contraseña. El teléfono móvil es opcional.",
    "contact_hint_crew": "El correo electrónico es obligatorio para registrarse y restablecer la contraseña. El teléfono móvil es opcional.",
    "email_required": "El correo electrónico es obligatorio para registrarse.",
    "email_required_admin": "El correo electrónico es obligatorio para registrarse.",
    "contact_required_manager_crew": "El correo electrónico es obligatorio para registrarse.",
    "reset_password": "Restablecer Contraseña",
    "enter_username_to_reset": "Ingrese su nombre de usuario o correo electrónico para restablecer la contraseña:",
    "enter_username": "Por favor ingrese su nombre de usuario o correo electrónico",
    "submit": "Enviar",
    "set_new_password": "Establecer Nueva Contraseña",
    "new_password": "Nueva Contraseña",
    "confirm_new_password": "Confirmar Nueva Contraseña",
    "save_new_password": "Guardar Nueva Contraseña",
    "reset_password_for": "Restablecer contraseña para",
    "reset_link_sent": "Se ha enviado un enlace de restablecimiento de contraseña a su correo:",
    "email_simulated_notice": "El servicio de correo electrónico está en modo de simulación (RESEND_API_KEY no está configurada en Vercel):",
    "direct_reset_link": "Enlace directo para restablecer contraseña:",
    "contact_admin_for_reset": "Comuníquese con el administrador de su empresa para restablecer su contraseña:",
    "no_email_listed": "Sin correo registrado",
    "contact_company_admin": "Por favor contacte al administrador de su empresa.",
    "password_reset_success": "¡Contraseña restablecida con éxito! Inicie sesión con su nueva contraseña.",
    "manager": "Gerente",
    "admin": "Administrador",
    "crew": "Personal (Crew)",
    "super_admin": "Super Administrador",
    "create_account_btn": "Registrarse",
    "back_to_login": "Volver a Iniciar Sesión",
    "welcome": "Bienvenido",
    "my_projects": "Mis Proyectos",
    "add_project": "+ Añadir Proyecto",
    "create_new_project": "Crear Nuevo Proyecto",
    "project_name": "Nombre del Proyecto *:",
    "working_address": "Dirección de Trabajo *:",
    "customer_name": "Nombre del Cliente *:",
    "customer_phone": "Teléfono del Cliente *:",
    "customer_billing_address": "Dirección de Facturación *:",
    "same_as_working": "Misma que la de trabajo",
    "customer_email_optional": "Correo del Cliente (opcional):",
    "enter_project_name": "Ingrese nombre del proyecto...",
    "enter_working_address": "Ingrese dirección de trabajo...",
    "enter_customer_name": "Ingrese nombre del cliente...",
    "enter_customer_phone": "Ingrese teléfono del cliente...",
    "enter_customer_billing": "Ingrese dirección de facturación...",
    "enter_customer_email": "Ingrese correo del cliente...",
    "save_project": "Guardar Proyecto",
    "cancel": "Cancelar",
    "edit_project": "Editar Proyecto",
    "edit_project_info": "Editar Información del Proyecto",
    "update_project": "Actualizar Proyecto",
    "project_console": "Consola del Proyecto",
    "back_to_dashboard": "← Volver al Panel",
    "back_to_projects": "← Volver a Proyectos",
    "project_status": "Estado del Proyecto:",
    "draft": "Borrador (Draft)",
    "in_progress": "En Progreso (In-Porgress)",
    "sent_to_client": "Enviado al Cliente (Sent to Client)",
    "signed": "Firmado (Signed)",
    "signed_unpaid": "Firmado No Pagado (Signed_Unpaid)",
    "terminated": "Terminado (Terminated)",
    "remaining_balance_status": "Saldo Restante (Remaining Balance)",
    "done": "Terminado (Done)",
    "edit_project_info_btn": "Editar Información del Proyecto",
    "contracts": "Contratos",
    "notes": "Notas",
    "reply": "Responder",
    "replies": "Respuestas",
    "write_a_reply": "Escribe una respuesta...",
    "send": "Enviar",
    "reply_cannot_be_empty": "La respuesta no puede estar vacía",
    "failed_to_submit_reply": "Error al enviar la respuesta",
    "add_contract_btn": "+ Añadir Contrato",
    "add_change_order_btn": "+ Añadir Orden de Cambio",
    "uncontract_notes": "Notas sin Contrato (Uncontract Notes)",
    "crews_can_view_contract_payment": "Los equipos pueden ver el contrato y el pago",
    "draft_contract": "Contrato Borrador (Draft Contract)",
    "signed_contract": "Contrato Firmado (Signed Contract)",
    "change_order": "Orden de Cambio (Change Order)",
    "void_contract": "Contrato Anulado (Void Contract)",
    "terminated_notes": "Documento de Terminación",
    "termination_doc": "Documento de Terminación",
    "add_termination_document": "Añadir Documento de Terminación",
    "termination_modal_desc": "Por favor ingrese el motivo de terminación, dibuje su firma y seleccione fecha y hora.",
    "termination_reason": "Detalles / Motivo de Terminación *:",
    "date_time": "Fecha y Hora *:",
    "terminate_project": "Terminar Proyecto",
    "contract_date": "Fecha del Contrato:",
    "expiration_date": "Fecha de Vencimiento:",
    "next_preview_change_order": "Siguiente: Vista Previa de la Orden de Cambio",
    "add_note_btn": "+ Añadir Nota",
    "payments": "Pagos (Payments)",
    "deposit_paid_full": "Depósito Pagado Completo (Deposit Paid Full)",
    "payment_status": "Estado de Pago:",
    "remaining_balance": "Saldo Restante:",
    "na": "N/A",
    "unpaid": "No Pagado (Unpaid)",
    "deposit_paid": "Depósito Pagado (Deposit Paid)",
    "paid_in_full": "Pagado por Completo (Paid in Full)",
    "total_payments_recorded": "Total de Pagos Registrados",
    "add_payment_btn": "+ Registrar Pago",
    "add_new_payment": "Registrar Nuevo Pago",
    "payment_amount": "Monto ($) *:",
    "payment_date": "Fecha *:",
    "payment_method": "Método *:",
    "payment_notes": "Notas (Opcional):",
    "save_payment": "Guardar Pago",
    "upload_receipts": "Subir Recibo (Foto/PDF):",
    "cash": "Efectivo (Cash)",
    "credit_card": "Tarjeta de Crédito (Credit Card)",
    "check": "Cheque (Check)",
    "zelle": "Zelle",
    "bank_transfer": "Transferencia Bancaria (Bank Transfer)",
    "no_payments": "No se encontraron pagos registrados.",
    "add_new_note": "Añadir Nueva Nota",
    "note_content": "Contenido de la Nota *:",
    "item_price_optional": "Precio del Artículo (opcional):",
    "upload_attachments": "Subir fotos/videos (Fotos máx. 5MB, Videos máx. 1min/7mins premium, Máx. 2 adjuntos por nota, 20 por proyecto):",
    "premium_membership": "Membresía Premium",
    "confirm_premium_upgrade": "¿Confirmar pago de $4.99/mes para actualizar a Premium?",
    "premium_upgrade_success": "¡Actualización exitosa a membresía Premium!",
    "save_note": "Guardar Nota",
    "create_new_contract": "Crear Nuevo Contrato",
    "seller_name": "Nombre del Vendedor *:",
    "customer_email": "Correo del Cliente *:",
    "price": "Precio *:",
    "contract_date": "Fecha del Contrato *:",
    "preview_contract_items": "Previsualizar Artículos del Contrato",
    "next_preview_contract": "Siguiente: Previsualizar Contrato",
    "preview_contract_items_title": "Previsualizar Artículos del Contrato",
    "preview_contract_items_desc": "Revise y edite los artículos extraídos de las notas. El precio total se actualizará automáticamente.",
    "item_description": "Descripción del Artículo",
    "item_price_usd": "Precio del Artículo ($)",
    "total_price": "Precio Total ($):",
    "confirm_apply": "Confirmar y Aplicar",
    "contract_preview": "Previsualizar Contrato",
    "confirm": "Confirmar",
    "signature_finalize": "Firma y Finalización",
    "signature_method": "Método de Firma:",
    "draw_signature": "Dibujar firma ahora",
    "sign_later": "Firmar más tarde con enlace por correo",
    "draw_signature_here": "Dibuje su Firma Aquí:",
    "clear": "Limpiar",
    "client_email_sig": "Correo del Cliente para el Enlace de Firma:",
    "save_contract": "Guardar Contrato",
    "admin_console": "Consola del Administrador",
    "pending_approvals": "Aprobaciones Pendientes",
    "company_projects": "Proyectos de la Empresa",
    "company_info_tab": "Información de la Empresa",
    "pending_approvals_header": "Lista de Aprobaciones Pendientes",
    "all_projects": "Todos los Proyectos",
    "company_branding_info": "Información de Marca de la Empresa",
    "back_to_admin_console": "← Volver a Consola Administrador",
    "company_official_name": "Nombre Oficial de la Empresa:",
    "company_logo_image": "Imagen del Logo de la Empresa:",
    "company_name_card": "Tarjeta de Presentación / Dirección / Contacto (soporta HTML):",
    "save_branding_info": "Guardar Información de Marca",
    "super_admin_console": "Consola del Super Administrador",
    "all_users": "Todos los Usuarios",
    "all_customers": "Todos los Clientes",
    "users_list": "Lista de Usuarios",
    "registered_customers": "Clientes Registrados",
    "assign_crew_members": "Asignar Personal",
    "select_project": "Seleccionar Proyecto:",
    "select_crews": "Seleccionar Personal:",
    "save_assignments": "Guardar Asignaciones",
    "log_out": "Cerrar Sesión",
    "tab_projects": "Proyectos (Projects)",
    "tab_company_info": "Información de Empresa (Company Info)",
    "tab_people": "Personal (People)",
    "company_employees": "Lista de Empleados de la Empresa",
    "email": "Correo Electrónico",
    "cell_phone": "Teléfono Móvil",
    "status": "Estado",
    "actions": "Acciones",
    "active": "Activo",
    "inactive": "Inactivo",
    "deactive": "Desactivado",
    "deactivated": "Desactivado",
    "activate": "Activar",
    "deactivate": "Desactivar",
    "pending_approval": "Pendiente de Aprobación",
    "approve": "Aprobar",
    "deny": "Denegar",
    "cannot_deactivate_self": "No puede desactivar su propia cuenta de administrador",
    "cannot_change_own_role": "No puede cambiar su propio rol",
    "confirm_change_role": "¿Está seguro de que desea cambiar el rol de este usuario?",
    "confirm_deactivate_user": "¿Está seguro de que desea desactivar a este usuario? No podrá iniciar sesión.",
    "confirm_activate_user": "¿Está seguro de que desea reactivar a este usuario?",
    "confirm_reset_user_password": "¿Está seguro de que desea enviar un correo de restablecimiento de contraseña a este usuario?",
    "reset_email_sent_success": "¡Correo de restablecimiento de contraseña enviado exitosamente!",
    "temp_password_assigned": "¡Correo de restablecimiento de contraseña enviado exitosamente!",
    "step1_review_add_notes": "Revisar y Agregar Notas",
    "step2_contract_details": "Detalles del Contrato",
    "step1_desc": "Revise las notas existentes o agregue nuevas notas con precios antes de continuar con los detalles del contrato.",
    "step1_notes_instruction": "Todas las notas no descontractadas se incluirán como partidas en el contrato.",
    "notes_summary": "Notas Incluidas en el Contrato:",
    "estimated_contract_price": "Precio Estimado del Contrato:",
    "project_notes": "Notas del Proyecto",
    "next_step": "Siguiente: Detalles del Contrato →",
    "back_to_notes": "← Volver",
    "included_in_contract": "Incluido en Contrato",
    "uncontracted_badge": "No Contractual",
    "exclude_from_contract": "Excluir del Contrato",
    "include_in_contract": "Incluir en Contrato",
    "no_notes_for_project": "No se encontraron notas para este proyecto. ¡Puede agregar una usando el formulario de la izquierda!",
    "no_data": "No se encontraron datos"
  }
};

function t(key, defaultValue = '') {
    const lang = localStorage.getItem('lang') || 'en';
    return (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || defaultValue || key;
}

function applyTranslations(lang) {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) {
            el.innerText = TRANSLATIONS[lang][key];
        }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) {
            el.placeholder = TRANSLATIONS[lang][key];
        }
    });

    document.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.getAttribute('data-i18n-title');
        if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) {
            el.title = TRANSLATIONS[lang][key];
        }
    });

    const selector = document.getElementById('language-select');
    if (selector) {
        selector.value = lang;
    }

    updateSignupRoleHints();
}

function updateSignupRoleHints() {
    const roleEl = document.getElementById('signup-role');
    const emailEl = document.getElementById('signup-email');
    const cellEl = document.getElementById('signup-cellphone');
    const hintEl = document.getElementById('signup-role-contact-hint');
    if (!roleEl || !emailEl || !cellEl) return;

    emailEl.placeholder = t('email_placeholder_required', 'Email Address * (Required)');
    cellEl.placeholder = t('cell_phone_optional', 'Cell Phone (Optional)');
    if (hintEl) hintEl.innerText = t('contact_hint_all', 'Email address is required to sign up and receive password reset emails. Cell phone is optional.');
    updateCompanyInputMode();
}

function onSignupRoleChange() {
    updateSignupRoleHints();
}

function updateCompanyInputMode() {
    const roleEl = document.getElementById('signup-role');
    const adminModeGroup = document.getElementById('admin-company-mode-group');
    const companyNameContainer = document.getElementById('company-name-container');
    const companyIdContainer = document.getElementById('company-id-container');
    const adminModeNew = document.getElementById('admin-mode-new');

    if (!roleEl) return;
    const role = roleEl.value;

    if (role === 'admin') {
        if (adminModeGroup) adminModeGroup.style.display = 'flex';
        const isNewCompany = !adminModeNew || adminModeNew.checked;
        if (companyNameContainer) companyNameContainer.style.display = isNewCompany ? 'block' : 'none';
        if (companyIdContainer) companyIdContainer.style.display = isNewCompany ? 'none' : 'block';
    } else {
        if (adminModeGroup) adminModeGroup.style.display = 'none';
        if (companyNameContainer) companyNameContainer.style.display = 'none';
        if (companyIdContainer) companyIdContainer.style.display = 'block';
    }
}

function changeLanguage(lang) {
    localStorage.setItem('lang', lang);
    applyTranslations(lang);
    
    // Refresh dynamic parts of current active view
    if (currentActiveView) {
        navigate(currentActiveView, false);
    }
}


// Function to generate the 10 text fields in the popup
function openContractModal() {
    const container = document.getElementById('modal-fields');
    container.innerHTML = ''; // Clear old fields

    for (let i = 1; i <= 10; i++) {
        const input = document.createElement('input');
        input.placeholder = `Text field ${i}`;
        input.className = "contract-input";
        container.appendChild(input);
    }
    document.getElementById('modal').style.display = 'block';
}

function startContractPreview() {
    const customer = document.getElementById('cust-name').value.trim();
    const seller = document.getElementById('my-name').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const price = document.getElementById('price').value;
    const date = document.getElementById('contract-date').value;
    const company = sessionStorage.getItem('company');
    const projectName = currentFolder ? currentFolder.name : '';

    if (!customer || !price) {
        return alert("Customer Name and Price are mandatory fields");
    }

    const workingAddress = currentFolder ? currentFolder.workingAddress : '';
    const billingAddress = currentFolder ? currentFolder.customerBillingAddress : '';

    const itemsParam = encodeURIComponent(JSON.stringify(contractItems || []));
    const url = API_BASE_URL + `/api/preview-pdf?company=${encodeURIComponent(company)}&customer=${encodeURIComponent(customer)}&seller=${encodeURIComponent(seller)}&price=${encodeURIComponent(price)}&date=${encodeURIComponent(date)}&projectName=${encodeURIComponent(projectName)}&items=${itemsParam}&workingAddress=${encodeURIComponent(workingAddress)}&billingAddress=${encodeURIComponent(billingAddress)}`;
    
    // Set iframe src
    document.getElementById('pdf-preview-iframe').src = url;
    
    navigate('final-contract-preview');
}

function confirmFinalPreview() {
    // Reset signature method and clear canvas
    const methodSelect = document.getElementById('sig-method');
    if (methodSelect) {
        methodSelect.value = 'draw';
        toggleSigMethod();
    }
    clearCanvas();
    navigate('contract-signature');
}

function cancelFinalPreview() {
    currentAddContractStep = 2;
    navigate('add-contract');
}

function cancelSignatureView() {
    currentAddContractStep = 2;
    navigate('add-contract');
}

async function finalSaveContract(event) {
    return withButtonLock(event, async () => {
        const username = sessionStorage.getItem('username');
        const canvas = document.getElementById('sig-canvas');
        const signatureImage = canvas.toDataURL('image/png');
        const sigMethod = document.getElementById('sig-method').value;
        const signLater = sigMethod === 'link';
        const email = document.getElementById('cust-email').value.trim();

        if (signLater) {
            if (!email) {
                return alert("Customer email is required for Sign Later option");
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                return alert("Please enter a valid email address");
            }
        }

        if (!signLater) {
            // Validate that signature canvas is not blank
            const ctx = canvas.getContext('2d');
            const pixelBuffer = new Uint32Array(
                ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer
            );
            const isBlank = !pixelBuffer.some(color => color !== 0);
            if (isBlank) {
                return alert("Please sign the contract on the signature pad before saving.");
            }
        }

        const contractData = {
            customer: document.getElementById('cust-name').value.trim(),
            seller: document.getElementById('my-name').value.trim(),
            phone: document.getElementById('phone').value.trim(),
            price: document.getElementById('price').value,
            date: document.getElementById('contract-date').value,
            template: 'company_default',
            signLater: signLater,
            email: email,
            signature: signatureImage,
            items: contractItems || [],
            voidExisting: shouldVoidExistingContracts,
            isChangeOrder: isChangeOrderFlow,
            expirationDate: document.getElementById('contract-expiration-date').value
        };

        if (!contractData.customer || !contractData.price) return alert("Please fill in the details");

        const res = await fetch('/api/add-contract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, folderId: currentFolderId, contractData })
        });

        if (res.ok) {
            // Clear all inputs on success
            document.getElementById('cust-name').value = '';
            document.getElementById('phone').value = '';
            document.getElementById('price').value = '';
            const emailInput = document.getElementById('cust-email');
            if (emailInput) emailInput.value = '';
            document.getElementById('contract-expiration-date').value = '';
            clearCanvas();
            
            navigate('work');
            loadWorkData();
        } else {
            const err = await res.json().catch(() => ({}));
            alert(err.message || "Failed to save contract");
        }
    });
}

function updateRemainingBalance(folder) {
    const remainingBalanceEl = document.getElementById('remaining-balance-value');
    if (!remainingBalanceEl) return;
    if (!folder) {
        remainingBalanceEl.innerText = '$0.00';
        return;
    }

    let totalProjectPrice = 0;
    // 1. Calculate from active contracts (non-void base contract + change orders)
    if (folder.contracts && Array.isArray(folder.contracts) && folder.contracts.length > 0) {
        folder.contracts.forEach(c => {
            if (!c.void) {
                totalProjectPrice += parseNumericPrice(c.price);
            }
        });
    }
    // 2. If no active contracts exist, calculate from contracted notes
    if (totalProjectPrice === 0 && folder.notes && Array.isArray(folder.notes)) {
        folder.notes.forEach(note => {
            if (!isNoteUncontracted(note)) {
                totalProjectPrice += parseNumericPrice(note.price);
            }
        });
    }

    let totalPayments = 0;
    if (folder.payments && Array.isArray(folder.payments) && folder.payments.length > 0) {
        folder.payments.forEach(p => {
            totalPayments += parseNumericPrice(p.amount);
        });
    }

    const remainingBalance = Math.max(0, totalProjectPrice - totalPayments);
    remainingBalanceEl.innerText = `$${remainingBalance.toFixed(2)}`;
}

function renderPayments(folder) {
    const container = document.getElementById('payments-list');
    if (!container) return;

    const payments = (folder && folder.payments && Array.isArray(folder.payments)) ? folder.payments : [];

    if (payments.length > 0) {
        let totalPaymentsAmount = 0;
        payments.forEach(p => {
            totalPaymentsAmount += parseNumericPrice(p.amount);
        });

        const summaryHtml = `
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
                <span style="font-weight: 600; color: #334155; font-size: 13px;">${t('total_payments_recorded', 'Total Payments')}:</span>
                <span style="font-weight: 700; color: #1e293b; font-size: 14px;">$${totalPaymentsAmount.toFixed(2)} (${payments.length})</span>
            </div>
        `;

        const listHtml = payments.map(payment => {
            const amountFormatted = parseNumericPrice(payment.amount).toFixed(2);
            const badgeHtml = payment.depositPaidFull ? `
                <span style="font-size: 10px; margin-left: 8px; padding: 2px 6px; border-radius: 4px; background: #def7ec; font-weight: bold; color: #03543f;">
                    ${t('deposit_paid_full', 'Deposit Paid Full')}
                </span>
            ` : '';
            const rawMethod = payment.method || 'Cash';
            const methodKey = String(rawMethod).toLowerCase().replace(/\s+/g, '_');
            const methodText = t(methodKey, rawMethod);
            const dateText = payment.date || '';

            return `
                <div style="border-bottom: 1px solid #ddd; padding: 10px; margin-bottom: 5px; background: #ffffff; border-radius: 4px;">
                    <p style="margin: 0 0 4px 0;"><strong>Amount:</strong> $${amountFormatted}${badgeHtml}</p>
                    <p style="margin: 0 0 4px 0;"><strong>Method:</strong> ${escapeHtml(methodText)}</p>
                    <p style="margin: 0 0 4px 0;"><strong>Date:</strong> ${escapeHtml(dateText)}</p>
                    ${payment.notes ? `<p style="font-size: 12px; color: #555; margin-top: 4px; margin-bottom: 8px;"><strong>Notes:</strong> ${escapeHtml(payment.notes)}</p>` : ''}
                    ${payment.receipts && payment.receipts.length > 0 ? `
                        <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px;">
                            ${payment.receipts.map(receipt => {
                                if (receipt.startsWith('data:application/pdf')) {
                                    return `
                                        <a href="${receipt}" target="_blank" style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; padding: 4px 8px; background: #fee2e2; border-radius: 4px; color: #991b1b; text-decoration: none; border: 1px solid #fca5a5; font-weight: 500;">
                                            📄 PDF Receipt
                                        </a>
                                    `;
                                } else {
                                    return `<img src="${receipt}" style="max-width: 60px; max-height: 60px; object-fit: cover; border-radius: 4px; cursor: pointer; border: 1px solid #ddd;" onclick="viewFullImage('${receipt}')">`;
                                }
                            }).join('')}
                        </div>
                    ` : ''}
                </div>
            `;
        }).join('');

        container.innerHTML = summaryHtml + listHtml;
    } else {
        container.innerHTML = `<p>${t('no_payments', 'No payments recorded for this project.')}</p>`;
    }
}

async function loadWorkData() {
    const username = sessionStorage.getItem('username');
    const role = sessionStorage.getItem('role');
    let folder = null;
    if (currentFolderId) {
        const directRes = await fetch(`/api/folder?id=${currentFolderId}&username=${encodeURIComponent(username || '')}`);
        if (directRes.ok) {
            const data = await directRes.json();
            folder = data.folder;
        }
    }
    if (!folder) {
        const res = await fetch(`/api/folders?username=${username}`);
        const folders = await res.json().catch(() => []);
        folder = folders.find(f => String(f.id) === String(currentFolderId));
    }

    if (folder) {
        const canView = canCurrentUserViewContractPayment(folder);

        // Merge with in-memory currentFolder payments so newly added payments are never lost
        if (canView && currentFolder && String(currentFolder.id) === String(currentFolderId) && currentFolder.payments && Array.isArray(currentFolder.payments) && currentFolder.payments.length > 0) {
            if (!folder.payments) folder.payments = [];
            currentFolder.payments.forEach(p => {
                if (!folder.payments.some(fp => String(fp.id) === String(p.id))) {
                    folder.payments.push(p);
                }
            });
        }
        currentFolder = folder;

        const contractsCol = document.getElementById('contracts-column');
        const paymentsCol = document.getElementById('payments-column');
        const remainingBalanceContainer = document.getElementById('remaining-balance-container');
        if (contractsCol) contractsCol.style.display = canView ? 'block' : 'none';
        if (paymentsCol) paymentsCol.style.display = canView ? 'block' : 'none';
        if (remainingBalanceContainer) remainingBalanceContainer.style.display = canView ? 'flex' : 'none';
        const select = document.getElementById('project-status-select');
        if (select) {
            select.value = folder.status || 'Draft';
            select.disabled = (role !== 'manager' && role !== 'admin');
        }

        const editBtn = document.getElementById('edit-project-btn');
        if (editBtn) {
            editBtn.style.display = (role === 'crew') ? 'none' : 'inline-block';
        }
        
        // Update work view title to reflect updated name
        const title = document.getElementById('folder-title');
        if (title) title.innerText = `Project: ${folder.name}`;

        const paymentSelect = document.getElementById('payment-status-select');
        if (paymentSelect) {
            paymentSelect.value = folder.paymentStatus || 'N/A';
            paymentSelect.disabled = (role !== 'manager' && role !== 'admin');
        }

        // Calculate and update Remaining Balance on top of work page
        if (canView) {
            updateRemainingBalance(folder);
        } else {
            const remainingBalanceEl = document.getElementById('remaining-balance-value');
            if (remainingBalanceEl) remainingBalanceEl.innerText = '$0.00';
        }

        // Toggle Add Contract button visibility
        const addContractBtn = document.getElementById('add-contract-btn');
        if (addContractBtn) {
            addContractBtn.style.display = (canView && (folder.status === 'Draft' || folder.status === 'Signed_Unpaid')) ? 'inline-block' : 'none';
        }

        // Toggle Add Change Order button visibility
        const addChangeOrderBtn = document.getElementById('add-change-order-btn');
        if (addChangeOrderBtn) {
            addChangeOrderBtn.style.display = (canView && (folder.status === 'Signed_Unpaid' || folder.status === 'Sent to Client')) ? 'inline-block' : 'none';
        }

        // Toggle Termination Doc banner visibility
        const termDisplay = document.getElementById('termination-doc-display');
        if (termDisplay) {
            if (canView && folder.status === 'Terminated' && folder.terminationDoc) {
                termDisplay.classList.remove('hidden');
                document.getElementById('term-doc-text').innerText = folder.terminationDoc.text || '';
                document.getElementById('term-doc-sig').src = folder.terminationDoc.signature || '';
                document.getElementById('term-doc-date').innerText = folder.terminationDoc.date || '';
            } else {
                termDisplay.classList.add('hidden');
            }
        }
    }

    const canViewFinal = canCurrentUserViewContractPayment(currentFolder);
    if (canViewFinal) {
        // Render Contracts
        loadContracts();

        // Render Payments directly using currentFolder
        renderPayments(currentFolder);
    } else {
        const contractsList = document.getElementById('contracts-list');
        if (contractsList) contractsList.innerHTML = '';
        const paymentsList = document.getElementById('payments-list');
        if (paymentsList) paymentsList.innerHTML = '';
    }

    // Call your existing loadNotes logic
    loadNotes(false);
}

async function loadPayments(forceFetch = false) {
    if (!forceFetch && currentFolder && String(currentFolder.id) === String(currentFolderId)) {
        renderPayments(currentFolder);
        return;
    }
    let folder = currentFolder;
    const username = sessionStorage.getItem('username');
    if (currentFolderId) {
        const directRes = await fetch(`/api/folder?id=${currentFolderId}&username=${encodeURIComponent(username || '')}`);
        if (directRes.ok) {
            const data = await directRes.json();
            folder = data.folder;
            if (currentFolder && String(currentFolder.id) === String(currentFolderId) && currentFolder.payments && currentFolder.payments.length > 0) {
                if (!folder.payments) folder.payments = [];
                currentFolder.payments.forEach(p => {
                    if (!folder.payments.some(fp => String(fp.id) === String(p.id))) {
                        folder.payments.push(p);
                    }
                });
            }
            currentFolder = folder;
        }
    }
    renderPayments(folder);
}

async function savePayment(event) {
    return withButtonLock(event, async () => {
        const amountEl = document.getElementById('payment-amount');
        const dateEl = document.getElementById('payment-date');
        const methodEl = document.getElementById('payment-method');
        const notesEl = document.getElementById('payment-notes');
        const depositPaidFullEl = document.getElementById('payment-deposit-paid-full');

        const rawAmount = amountEl ? amountEl.value.trim().replace(/^\$/, '').replace(/,/g, '') : '';
        const numAmount = parseFloat(rawAmount);
        const date = dateEl ? dateEl.value : '';
        const method = methodEl ? methodEl.value : 'Cash';
        const notes = notesEl ? notesEl.value.trim() : '';
        const depositPaidFull = depositPaidFullEl ? depositPaidFullEl.checked : false;

        if (isNaN(numAmount) || numAmount <= 0) {
            alert("Please enter a valid positive payment amount.");
            return;
        }
        if (!date) {
            alert("Please select a date.");
            return;
        }

        const username = sessionStorage.getItem('username');
        const res = await fetch('/api/add-payment', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: username,
                folderId: currentFolderId,
                amount: numAmount,
                date: date,
                method: method,
                depositPaidFull: depositPaidFull,
                notes: notes,
                receipts: paymentReceiptsData
            })
        });

        if (res.ok) {
            const data = await res.json().catch(() => ({}));

            // Clear inputs
            if (amountEl) amountEl.value = '';
            if (dateEl) dateEl.value = '';
            if (notesEl) notesEl.value = '';
            if (depositPaidFullEl) depositPaidFullEl.checked = false;
            const previewContainer = document.getElementById('payment-receipt-preview-container');
            if (previewContainer) previewContainer.innerHTML = '';
            const receiptInput = document.getElementById('payment-receipt-input');
            if (receiptInput) receiptInput.value = '';
            paymentReceiptsData = [];

            // Update currentFolder in memory immediately
            if (!currentFolder || String(currentFolder.id) !== String(currentFolderId)) {
                currentFolder = { id: currentFolderId, payments: [] };
            }
            if (!currentFolder.payments || !Array.isArray(currentFolder.payments)) {
                currentFolder.payments = [];
            }
            if (data.payments && Array.isArray(data.payments)) {
                currentFolder.payments = data.payments;
            } else {
                const newPaymentRecord = data.payment || {
                    id: Date.now(),
                    amount: numAmount,
                    date: date,
                    method: method,
                    depositPaidFull: depositPaidFull,
                    notes: notes,
                    receipts: []
                };
                if (!currentFolder.payments.some(p => String(p.id) === String(newPaymentRecord.id))) {
                    currentFolder.payments.push(newPaymentRecord);
                }
            }

            if (data.paymentStatus) {
                currentFolder.paymentStatus = data.paymentStatus;
            } else if (depositPaidFull) {
                currentFolder.paymentStatus = 'Deposit Paid';
            }

            const paymentSelect = document.getElementById('payment-status-select');
            if (paymentSelect && currentFolder.paymentStatus) {
                paymentSelect.value = currentFolder.paymentStatus;
            }

            // Immediately render payments list and update remaining balance on the page
            renderPayments(currentFolder);
            updateRemainingBalance(currentFolder);

            // Navigate back to work view
            navigate('work');

            // Refresh project state from server
            await loadWorkData();
        } else {
            const err = await res.json().catch(() => ({}));
            alert(err.message || "Failed to save payment");
        }
    });
}

async function updatePaymentStatus() {
    const select = document.getElementById('payment-status-select');
    if (!select) return;
    const paymentStatus = select.value;

    const res = await fetch('/api/project/update-payment-status', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ folderId: currentFolderId, paymentStatus: paymentStatus })
    });

    if (res.ok) {
        alert("Payment status updated successfully!");
    } else {
        alert("Failed to update payment status");
    }
}

// Helper to switch views
function toggleView(viewId) {
    document.getElementById('login-section').classList.add('hidden');
    document.getElementById('signup-section').classList.add('hidden');
    const forgotSection = document.getElementById('forgot-password-section');
    if (forgotSection) forgotSection.classList.add('hidden');
    const tokenSection = document.getElementById('reset-password-token-section');
    if (tokenSection) tokenSection.classList.add('hidden');

    const targetEl = document.getElementById(viewId);
    if (targetEl) targetEl.classList.remove('hidden');

    if (viewId === 'forgot-password-section') {
        const resetUser = document.getElementById('reset-username');
        if (resetUser) resetUser.value = '';
        const msg = document.getElementById('reset-password-message');
        if (msg) {
            msg.style.display = 'none';
            msg.innerHTML = '';
        }
    }

    if (viewId === 'signup-section') {
        // Clear signup fields
        document.getElementById('new-user').value = '';
        document.getElementById('new-pass').value = '';
        document.getElementById('signup-fullname').value = '';
        document.getElementById('signup-company').value = '';
        const compIdEl = document.getElementById('signup-company-id');
        if (compIdEl) compIdEl.value = '';
        document.getElementById('signup-role').value = 'admin';
        const adminModeNew = document.getElementById('admin-mode-new');
        if (adminModeNew) adminModeNew.checked = true;
        const emailEl = document.getElementById('signup-email');
        if (emailEl) emailEl.value = '';
        const cellEl = document.getElementById('signup-cellphone');
        if (cellEl) cellEl.value = '';
        updateSignupRoleHints();
        
        // Hide and clear suggestions
        const suggestionsDiv = document.getElementById('company-suggestions');
        if (suggestionsDiv) {
            suggestionsDiv.innerHTML = '';
            suggestionsDiv.style.display = 'none';
        }
        
        // Fetch existing companies for suggestion matching
        loadExistingCompanies();
    }
}

async function signup(event) {
    return withButtonLock(event, async () => {
        const user = document.getElementById('new-user').value.trim();
        const pass = document.getElementById('new-pass').value.trim();
        const fullname = document.getElementById('signup-fullname').value.trim();
        const role = document.getElementById('signup-role').value;
        const email = document.getElementById('signup-email') ? document.getElementById('signup-email').value.trim() : '';
        const cellphone = document.getElementById('signup-cellphone') ? document.getElementById('signup-cellphone').value.trim() : '';

        if (!user || !pass) return alert("Please fill in all fields");

        if (!email) {
            return alert(t('email_required', "Email is required for registration."));
        }

        let isNewCompany = false;
        let company = '';
        let companyId = '';

        if (role === 'admin') {
            const adminModeNew = document.getElementById('admin-mode-new');
            if (!adminModeNew || adminModeNew.checked) {
                isNewCompany = true;
                company = document.getElementById('signup-company').value.trim();
                if (!company) {
                    return alert(t('company_name_required', "Please enter Company Name!"));
                }
            } else {
                isNewCompany = false;
                companyId = document.getElementById('signup-company-id') ? document.getElementById('signup-company-id').value.trim() : '';
                if (!companyId) {
                    return alert(t('company_id_required', "Please enter the Company ID!"));
                }
            }
        } else {
            isNewCompany = false;
            companyId = document.getElementById('signup-company-id') ? document.getElementById('signup-company-id').value.trim() : '';
            if (!companyId) {
                return alert(t('company_id_required', "Please enter the Company ID!"));
            }
        }

        const payload = {
            username: user,
            password: pass,
            fullname,
            role,
            email,
            cellphone,
            isNewCompany
        };
        if (isNewCompany) {
            payload.company = company;
        } else {
            payload.companyId = companyId;
        }

        const res = await fetch('/api/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await res.json();

        if (result.success) {
            if (result.companyId && isNewCompany && role === 'admin') {
                alert(`${t('admin_signup_success_prefix', 'Account created successfully! Your Company ID is: ')}${result.companyId}\n\n${t('share_company_id_instruction', 'Share this Company ID with Managers, Crew members, or other Admins to join your company.')}`);
            } else if (result.pendingApproval) {
                alert("Account registered successfully! Your account is pending administrator approval before you can access projects.");
            } else {
                alert("Account created! Please login.");
            }
            toggleView('login-section');
        } else {
            alert(result.message);
        }
    });
}

let currentResetToken = null;
let currentResetUsername = null;

async function requestPasswordReset(event) {
    return withButtonLock(event, async () => {
        const usernameInput = document.getElementById('reset-username');
        const username = usernameInput ? usernameInput.value.trim() : '';
        const msgEl = document.getElementById('reset-password-message');

        if (!username) {
            return alert(t('enter_username', 'Please enter your username'));
        }

        if (msgEl) {
            msgEl.style.display = 'none';
            msgEl.innerHTML = '';
        }

        try {
            const res = await fetch('/api/request-password-reset', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username })
            });
            const result = await res.json();

            if (msgEl) {
                msgEl.style.display = 'block';
                if (res.ok) {
                    if (result.simulated) {
                        msgEl.style.backgroundColor = '#fffbeb';
                        msgEl.style.color = '#92400e';
                        msgEl.style.border = '1px solid #fde68a';
                        msgEl.innerHTML = `
                            <strong>⚠️ ${t('email_simulated_notice', 'Email delivery is currently in simulation mode (RESEND_API_KEY is not set in Vercel):')}</strong><br>
                            <span style="font-size: 13px; color: #78350f;">Recipient: ${escapeHtml(result.email)}</span><br>
                            <div style="margin-top: 10px; padding: 8px; background: #ffffff; border: 1px dashed #f59e0b; border-radius: 4px;">
                                <strong>${t('direct_reset_link', 'Direct Password Reset Link:')}</strong><br>
                                <a href="${result.resetLink}" style="color: #2563eb; font-weight: bold; word-break: break-all; text-decoration: underline;">${escapeHtml(result.resetLink)}</a>
                            </div>
                        `;
                    } else {
                        msgEl.style.backgroundColor = '#ecfdf5';
                        msgEl.style.color = '#065f46';
                        msgEl.style.border = '1px solid #a7f3d0';
                        msgEl.innerHTML = `<strong>✓ ${t('reset_link_sent', 'A password reset link has been sent to your email:')}</strong><br><span style="color: #047857; word-break: break-all;">${escapeHtml(result.email)}</span>`;
                    }
                } else {
                    msgEl.style.backgroundColor = '#fef2f2';
                    msgEl.style.color = '#991b1b';
                    msgEl.style.border = '1px solid #fecaca';
                    msgEl.innerHTML = `<strong>⚠️ ${escapeHtml(result.message || 'Error processing password reset request')}</strong>`;
                }
            }
        } catch (err) {
            alert("Network error: " + err.message);
        }
    });
}

function extractPasswordResetParams() {
    let token = '';
    let username = '';

    // 1. Check window.location.search (?token=...&username=... or HTML-encoded ?token=...&amp;username=...)
    if (window.location.search) {
        const normalizedSearch = window.location.search.replace(/&amp;/gi, '&');
        const sp = new URLSearchParams(normalizedSearch);
        if (sp.get('token')) token = sp.get('token');
        if (sp.get('username')) username = sp.get('username');
    }

    // 2. Check window.location.hash (#reset-password?token=... or #reset-password&token=...)
    if ((!token || !username) && window.location.hash) {
        const rawHash = window.location.hash.substring(1).replace(/&amp;/gi, '&');
        if (rawHash.includes('?')) {
            const hp = new URLSearchParams(rawHash.split('?')[1]);
            if (!token && hp.get('token')) token = hp.get('token');
            if (!username && hp.get('username')) username = hp.get('username');
        }
        if (!token || !username) {
            const cleanHash = rawHash.replace(/^reset-password&?/, '');
            const hp = new URLSearchParams(cleanHash);
            if (!token && hp.get('token')) token = hp.get('token');
            if (!username && hp.get('username')) username = hp.get('username');
        }
    }

    // 3. Regex fallback across full URL
    if (!token || !username) {
        const normalizedHref = window.location.href.replace(/&amp;/gi, '&');
        const tokenMatch = normalizedHref.match(/[?&#]token=([^&#]+)/);
        const userMatch = normalizedHref.match(/[?&#]username=([^&#]+)/);
        if (!token && tokenMatch) token = decodeURIComponent(tokenMatch[1]);
        if (!username && userMatch) username = decodeURIComponent(userMatch[1]);
    }

    return { token: (token || '').trim(), username: (username || '').trim() };
}

async function submitNewPassword(event) {
    return withButtonLock(event, async () => {
        const newPass = document.getElementById('new-reset-password').value;
        const confirmPass = document.getElementById('confirm-reset-password').value;
        const msgEl = document.getElementById('reset-token-message');

        if (!newPass || !confirmPass) {
            return alert("Please enter and confirm your new password");
        }
        if (newPass !== confirmPass) {
            return alert("Passwords do not match");
        }

        if (!currentResetToken || !currentResetUsername) {
            const params = extractPasswordResetParams();
            if (params.token) currentResetToken = params.token;
            if (params.username) currentResetUsername = params.username;
        }

        if (!currentResetToken) {
            const missingMsg = "Password reset token is missing from URL. Please use the complete link sent to your email.";
            if (msgEl) {
                msgEl.style.display = 'block';
                msgEl.style.backgroundColor = '#fef2f2';
                msgEl.style.color = '#991b1b';
                msgEl.style.border = '1px solid #fecaca';
                msgEl.innerText = missingMsg;
            } else {
                alert(missingMsg);
            }
            return;
        }

        try {
            const res = await fetch('/api/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: currentResetUsername,
                    token: currentResetToken,
                    newPassword: newPass
                })
            });
            const result = await res.json();
            if (res.ok) {
                alert(t('password_reset_success', "Password reset successfully! Please login with your new password."));
                toggleView('login-section');
            } else {
                if (msgEl) {
                    msgEl.style.display = 'block';
                    msgEl.style.backgroundColor = '#fef2f2';
                    msgEl.style.color = '#991b1b';
                    msgEl.style.border = '1px solid #fecaca';
                    msgEl.innerText = result.message || "Failed to reset password";
                } else {
                    alert(result.message);
                }
            }
        } catch (err) {
            alert("Error resetting password: " + err.message);
        }
    });
}

function updateAppLogoLink() {
    const logoLink = document.getElementById('header-logo-link');
    if (!logoLink) return;
    const username = sessionStorage.getItem('username');
    if (!username) {
        logoLink.href = "https://www.fieldsynchq.com/";
        logoLink.style.cursor = "pointer";
        logoLink.onclick = null;
    } else {
        logoLink.removeAttribute('href');
        logoLink.style.cursor = "default";
        logoLink.onclick = (e) => e.preventDefault();
    }
}

// Central navigation function
function navigate(view, pushState = true) {
    currentActiveView = view;
    document.querySelectorAll('div[id$="-view"], div[id$="-section"]').forEach(div => {
        div.classList.add('hidden');
    });

    if (pushState) {
        window.history.pushState({ view: view }, '', '#' + view);
    }

    const currentLang = localStorage.getItem('lang') || 'en';
    applyTranslations(currentLang);
    updateAppLogoLink();

    // Show the requested view
    if (view === 'dashboard') {
        const fullname = sessionStorage.getItem('fullname');
        const company = sessionStorage.getItem('company');
        const role = sessionStorage.getItem('role');

        const roleText = t(role ? role.toLowerCase() : '', role);
        document.getElementById('welcome-msg').innerText = `${t('welcome')}, ${fullname} (${roleText})`;
        
        const companyId = sessionStorage.getItem('companyId');
        const companyIdDisplay = companyId ? ` (ID: ${companyId})` : '';

        if (role === 'super admin') {
            document.getElementById('company-msg').innerHTML = `Workspace: ${company || 'Global'} <a href="#" id="super-admin-link" onclick="navigate('super-admin'); return false;" style="margin-left: 15px; font-size: 14px; color: var(--brand-blue); text-decoration: underline;">[${t('super_admin_console')}]</a>`;
        } else if (role === 'admin') {
            document.getElementById('company-msg').innerHTML = `Workspace: ${company}${companyIdDisplay} <a href="#" id="admin-link" onclick="navigate('admin'); return false;" style="margin-left: 15px; font-size: 14px; color: var(--brand-blue); text-decoration: underline;">[${t('admin_console')}]</a>`;
        } else if (role === 'manager') {
            document.getElementById('company-msg').innerHTML = `Workspace: ${company}${companyIdDisplay} <a href="#" id="manager-link" onclick="navigate('manager-console'); return false;" style="margin-left: 15px; font-size: 14px; color: var(--brand-blue); text-decoration: underline;">[${t('project_console')}]</a>`;
        } else {
            document.getElementById('company-msg').innerText = `Workspace: ${company}${companyIdDisplay}`;
        }
        
        const userNameSpan = document.querySelector('.user-name');
        if (userNameSpan) userNameSpan.innerText = fullname;

        const addProjBtn = document.getElementById('add-project-btn');
        if (addProjBtn) {
            addProjBtn.style.display = (role === 'crew') ? 'none' : 'inline-block';
        }

        document.getElementById('dashboard-view').classList.remove('hidden');
        loadFolders(); // Refresh list from server
    } else if (view === 'add-project') {
        document.getElementById('add-project-view').classList.remove('hidden');
    } else if (view === 'edit-project') {
        document.getElementById('edit-project-view').classList.remove('hidden');
    } else if (view === 'login') {
        document.getElementById('login-section').classList.remove('hidden');
    } else if (view === 'work') {
        isChangeOrderFlow = false;
        const role = sessionStorage.getItem('role');
        const contractsCol = document.getElementById('contracts-column');
        const paymentsCol = document.getElementById('payments-column');
        const remainingBalanceContainer = document.getElementById('remaining-balance-container');
        const addNoteBtn = document.getElementById('add-note-btn');

        const canView = canCurrentUserViewContractPayment(currentFolder);
        if (contractsCol) contractsCol.style.display = canView ? 'block' : 'none';
        if (paymentsCol) paymentsCol.style.display = canView ? 'block' : 'none';
        if (remainingBalanceContainer) remainingBalanceContainer.style.display = canView ? 'flex' : 'none';
        if (addNoteBtn) addNoteBtn.style.display = 'inline-block';

        const backBtn = document.getElementById('work-back-btn');
        if (backBtn) {
            if (role === 'admin') {
                backBtn.innerText = `← ${t('back_to_admin_console')}`;
                backBtn.onclick = () => navigate('admin');
            } else {
                backBtn.innerText = `← ${t('back_to_projects')}`;
                backBtn.onclick = () => navigate('dashboard');
            }
        }

        document.getElementById('work-view').classList.remove('hidden');
    } else if (view === 'add-note') {
        const canView = canCurrentUserViewContractPayment(currentFolder);
        document.getElementById('note-text').value = '';
        const priceInput = document.getElementById('note-price');
        if (priceInput) priceInput.value = '';
        const priceContainer = document.getElementById('note-price-container');
        if (priceContainer) priceContainer.style.display = canView ? 'block' : 'none';
        const uncontractInput = document.getElementById('note-uncontract');
        const uncontractContainer = document.getElementById('note-uncontract-container');
        if (uncontractInput) {
            if (!canView) {
                uncontractInput.checked = true;
                uncontractInput.disabled = true;
            } else {
                uncontractInput.checked = false;
                uncontractInput.disabled = false;
            }
        }
        if (uncontractContainer) {
            uncontractContainer.style.opacity = canView ? '1' : '0.75';
            uncontractContainer.title = canView ? '' : 'Crew members can only add uncontracted notes on this project';
        }
        const previewContainer = document.getElementById('note-photos-preview-container');
        if (previewContainer) previewContainer.innerHTML = '';
        notePhotosData = [];
        document.getElementById('add-note-view').classList.remove('hidden');
    } else if (view === 'contract-preview') {
        if (!canCurrentUserViewContractPayment(currentFolder)) {
            navigate('work', false);
            return;
        }
        document.getElementById('contract-preview-view').classList.remove('hidden');
    } else if (view === 'final-contract-preview') {
        if (!canCurrentUserViewContractPayment(currentFolder)) {
            navigate('work', false);
            return;
        }
        document.getElementById('final-contract-preview-view').classList.remove('hidden');
    } else if (view === 'contract-signature') {
        if (!canCurrentUserViewContractPayment(currentFolder)) {
            navigate('work', false);
            return;
        }
        document.getElementById('contract-signature-view').classList.remove('hidden');
    } else if (view === 'add-contract') {
        if (!canCurrentUserViewContractPayment(currentFolder)) {
            navigate('work', false);
            return;
        }
        document.getElementById('add-contract-view').classList.remove('hidden');
        
        const step2Title = document.getElementById('add-contract-step2-title');
        if (step2Title) {
            step2Title.innerText = isChangeOrderFlow ? (t('add_change_order') || "Add Change Order") : (t('create_new_contract') || "Add New Contract");
        }

        const nextBtn = document.querySelector('#add-contract-view button[onclick="startContractPreview()"]');
        if (nextBtn) {
            nextBtn.setAttribute('data-i18n', isChangeOrderFlow ? 'next_preview_change_order' : 'next_preview_contract');
        }

        if (!isChangeOrderFlow) {
            if (!document.getElementById('contract-date').value) {
                document.getElementById('contract-date').valueAsDate = new Date();
            }
            if (!document.getElementById('my-name').value) {
                document.getElementById('my-name').value = sessionStorage.getItem('fullname') || '';
            }
            
            // Default customer details from the current active folder
            if (currentFolder) {
                if (!document.getElementById('cust-name').value) {
                    document.getElementById('cust-name').value = currentFolder.customerName || '';
                }
                if (!document.getElementById('phone').value) {
                    document.getElementById('phone').value = currentFolder.customerPhone || '';
                }
                const emailInput = document.getElementById('cust-email');
                if (emailInput && !emailInput.value) {
                    emailInput.value = currentFolder.customerEmail || '';
                }
            }

            // Reset signature method and clear canvas if empty
            const methodSelect = document.getElementById('sig-method');
            if (methodSelect) {
                methodSelect.value = 'draw';
                toggleSigMethod();
            }
        }

        if (currentAddContractStep === 2) {
            goToContractStep2(false);
        } else {
            currentAddContractStep = 1;
            goToContractStep1();
        }

        applyTranslations(localStorage.getItem('lang') || 'en');
    } else if (view === 'add-payment') {
        if (!canCurrentUserViewContractPayment(currentFolder)) {
            navigate('work', false);
            return;
        }
        document.getElementById('add-payment-view').classList.remove('hidden');
        document.getElementById('payment-amount').value = '';
        document.getElementById('payment-date').valueAsDate = new Date();
        document.getElementById('payment-method').value = 'Cash';
        document.getElementById('payment-notes').value = '';
        document.getElementById('payment-deposit-paid-full').checked = false;
        paymentReceiptsData = [];
        const receiptPreviewContainer = document.getElementById('payment-receipt-preview-container');
        if (receiptPreviewContainer) receiptPreviewContainer.innerHTML = '';
        const receiptInput = document.getElementById('payment-receipt-input');
        if (receiptInput) receiptInput.value = '';
    } else if (view === 'manager-console') {
        const role = sessionStorage.getItem('role');
        if (role !== 'manager') {
            alert("Unauthorized access");
            return navigate('dashboard');
        }
        document.getElementById('manager-console-view').classList.remove('hidden');
        loadManagerConsole();
    } else if (view === 'admin') {
        const role = sessionStorage.getItem('role');
        if (role !== 'admin') {
            alert("Unauthorized access");
            return navigate('dashboard');
        }
        document.getElementById('admin-view').classList.remove('hidden');
        switchAdminTab('projects');
        loadAdminConsole();
    } else if (view === 'company-info') {
        const role = sessionStorage.getItem('role');
        if (role !== 'admin') {
            alert("Unauthorized access");
            return navigate('dashboard');
        }
        document.getElementById('admin-view').classList.remove('hidden');
        switchAdminTab('company-info');
    } else if (view === 'super-admin') {
        const role = sessionStorage.getItem('role');
        if (role !== 'super admin') {
            alert("Unauthorized access");
            return navigate('dashboard');
        }
        document.getElementById('super-admin-view').classList.remove('hidden');
        switchSuperTab('console');
    } else if (view === 'help') {
        const helpEl = document.getElementById('help-view');
        if (helpEl) helpEl.classList.remove('hidden');
        renderHelpPage();
    }
}

let previousViewBeforeHelp = null;

function openHelpPage() {
    if (currentActiveView && currentActiveView !== 'help') {
        previousViewBeforeHelp = currentActiveView;
    }
    navigate('help');
}

function goBackFromHelp() {
    const username = sessionStorage.getItem('username');
    if (previousViewBeforeHelp && previousViewBeforeHelp !== 'help') {
        const target = previousViewBeforeHelp;
        previousViewBeforeHelp = null;
        if (target === 'work' && currentFolderId) {
            navigate('work');
            loadWorkData();
            return;
        }
        if (username || target === 'login') {
            navigate(target);
            return;
        }
    }
    navigate(username ? 'dashboard' : 'login');
}

let currentHelpRoleFilter = 'all';

function setHelpRoleFilter(roleFilter) {
    currentHelpRoleFilter = roleFilter || 'all';
    renderHelpPage();
}

function renderHelpPage() {
    const container = document.getElementById('help-page-content');
    if (!container) return;

    const lang = localStorage.getItem('lang') || 'en';
    const loggedInRole = (sessionStorage.getItem('role') || '').toLowerCase();

    const copy = {
        en: {
            heroTitle: 'FieldSync Help Guide: Workflows by Role, Contracts & Payments',
            heroSubtitle: 'Step-by-step workflows for Admin, Manager, and Crew roles, plus how contract statuses, payment statuses, and remaining balance flow in FieldSync.',
            roleWorkflowTitle: '1. Workflow by Role (Admin, Manager, Crew)',
            roleWorkflowSub: 'Select a role below or view all three to see each role\'s exact workflow and permissions.',
            tabAll: 'All Roles',
            tabAdmin: 'Admin',
            tabManager: 'Manager',
            tabCrew: 'Crew',
            yourRoleBadge: 'Your Role',
            roleWorkflows: [
                {
                    key: 'admin',
                    cls: 'role-admin',
                    pill: 'pill-red',
                    badge: 'Admin',
                    subtitle: 'Company Owner & Full Workspace Administrator',
                    track: [
                        { title: 'Create Company', sub: 'Get Company ID', cls: 'node-red' },
                        { title: 'Company Info', sub: 'Logo & Branding', cls: 'node-slate' },
                        { title: 'Approve People', sub: 'Roles & Status', cls: 'node-blue' },
                        { title: 'Assign Projects', sub: 'Managers & Crews', cls: 'node-indigo' },
                        { title: 'Contracts & Pay', sub: 'Full Oversight', cls: 'node-green' }
                    ],
                    steps: [
                        '<b>Sign Up &amp; Company Setup:</b> Register as <b>Admin</b> (email required). Choose <b>Create New Company (First Admin)</b> to generate your unique <b>Company ID</b> (e.g., <code>CID-XXXXXX</code>), or join an existing company as a second Admin.',
                        '<b>Configure Company Branding:</b> Open <b>Admin Console → Company Info</b> to upload your Company Logo, Official Company Name, and Company Name Card (used automatically on all Contract PDFs).',
                        '<b>Manage People &amp; Approvals:</b> Share your Company ID so Managers and Crew can register. In <b>Admin Console → People</b> (or the Pending banner on Projects), <b>Approve</b> or <b>Deny</b> requests (denied users show as <b>Deactive</b> and cannot log in), change any employee\'s role (<b>Admin / Manager / Crew</b>), <b>Activate / Deactivate</b> accounts, or click <b>Reset Password</b> to send a password reset link email.',
                        '<b>Oversee Projects &amp; Team Assignments:</b> Create projects (<b>+ Add Project</b>), control whether <b>"Crews can view contract and payment"</b> is enabled, reassign Project Managers, and assign/unassign Crew members.',
                        '<b>Full Contract, Payment &amp; Status Control:</b> Open any company project to manage notes (toggle <i>Include / Exclude from Contract</i>), create Contracts &amp; Change Orders, record Payments, and update Project Status &amp; Payment Status.'
                    ],
                    note: '<b>Permissions Summary:</b> Full access across all company projects, people, branding, contracts, payments, and note pricing.'
                },
                {
                    key: 'manager',
                    cls: 'role-manager',
                    pill: 'pill-blue',
                    badge: 'Manager',
                    subtitle: 'Project Lead — Projects, Contracts, Payments & Crew Coordination',
                    track: [
                        { title: 'Sign Up', sub: 'With Company ID', cls: 'node-slate' },
                        { title: 'Create Project', sub: 'Set Crew Access', cls: 'node-blue' },
                        { title: 'Add Notes', sub: 'Scope & Prices', cls: 'node-indigo' },
                        { title: 'Create Contract', sub: 'Sign / Email Link', cls: 'node-emerald' },
                        { title: 'Track Payments', sub: 'Balance & Done', cls: 'node-green' }
                    ],
                    steps: [
                        '<b>Sign Up &amp; Get Approved:</b> Register as <b>Manager</b> using your email and your company\'s <b>Company ID</b>. Once approved by an Admin, log in with your <b>Username or Email</b>.',
                        '<b>Create Projects &amp; Assign Crews:</b> Click <b>+ Add Project</b> on Dashboard to enter project and customer details, choose whether <b>"Crews can view contract and payment"</b>, and open <b>Project Console</b> to assign Crew members to your projects.',
                        '<b>Document Notes &amp; Line-Item Prices:</b> Inside a project (<code>#work</code>), click <b>Add New Notes</b> to add work descriptions, photos/videos, and optional item prices. Check <b>Uncontract Notes</b> (or toggle <i>Exclude from Contract</i>) for internal/non-billable notes.',
                        '<b>Create Contracts &amp; Change Orders:</b> Click <b>Add Contract</b> → review contracted notes (Step 1) → enter contract details &amp; preview PDF (Step 2) → collect signature via <b>Sign Here</b> or <b>Sign Later with Link</b> (emails the customer). Use <b>Add Change Order</b> for extra work or <b>Add Contract</b> in <b>Signed_Unpaid</b> to VOID and replace a contract.',
                        '<b>Record Payments &amp; Close Out:</b> Click <b>+ Add Payment</b> to record one or multiple payments with receipts. Checking <b>Deposit Paid Full</b> automatically switches Payment Status to <b>Deposit Paid</b>. Update Project Status (<code>In-Progress</code> → <code>Remaining Balance</code> → <code>Done</code>, or <code>Terminated</code>) and mark Payment Status <b>Paid in Full</b> when Remaining Balance reaches <code>$0.00</code>.'
                    ],
                    note: '<b>Permissions Summary:</b> Manages own projects, crew assignments, notes, contracts, change orders, payments, and project/payment statuses. Cannot access Admin Console (People / Company Info).'
                },
                {
                    key: 'crew',
                    cls: 'role-crew',
                    pill: 'pill-emerald',
                    badge: 'Crew',
                    subtitle: 'Field Team — Assigned Projects, Field Notes & Photo/Video Updates',
                    track: [
                        { title: 'Sign Up', sub: 'With Company ID', cls: 'node-slate' },
                        { title: 'Admin Approves', sub: 'Account Active', cls: 'node-blue' },
                        { title: 'Open Project', sub: 'Assigned Only', cls: 'node-indigo' },
                        { title: 'Add Field Notes', sub: 'Photos & Replies', cls: 'node-emerald' }
                    ],
                    steps: [
                        '<b>Sign Up &amp; Get Approved:</b> Register as <b>Crew</b> using your email and your company\'s <b>Company ID</b>. Once approved by an Admin, sign in using your <b>Username or Email</b>.',
                        '<b>View Assigned Projects:</b> Your Dashboard lists only the projects assigned to you by an Admin or Manager. Click a project card to open its work page.',
                        '<b>When "Crews can view contract and payment" is OFF (Default):</b> Contracts, Payments, Remaining Balance, and Note Prices are <b>hidden</b>. You can read project notes (without prices), reply to Manager/Admin threads, and click <b>Add New Notes</b> to post field updates &amp; photos/videos — all added notes are automatically saved as <b>Uncontracted</b> with no price.',
                        '<b>When "Crews can view contract and payment" is ON:</b> You can additionally view Contracts (PDFs), Payments, Remaining Balance, and Note Prices on that project, and add notes with optional prices.',
                        '<b>Status Updates:</b> Project Status and Payment Status are read-only for Crew. Use note replies and photo/video uploads to keep your Manager and Admin updated on site progress.'
                    ],
                    note: '<b>Permissions Summary:</b> Sees only assigned projects. Financial visibility and contracted note creation are controlled per project by the <b>"Crews can view contract and payment"</b> checkbox.'
                }
            ],
            contractTitle: '2. Contract & Project Status Flow',
            contractSub: 'Every project starts in Draft and moves through contract creation, client signature, active work, and completion.',
            nodes: [
                { title: 'Draft', sub: 'Initial project', cls: 'node-slate' },
                { title: 'Sent to Client', sub: 'Auto (Sign Later)', cls: 'node-blue' },
                { title: 'Signed', sub: 'Auto on signature', cls: 'node-emerald' },
                { title: 'Signed_Unpaid', sub: 'Awaiting payment', cls: 'node-amber' },
                { title: 'In-Progress', sub: 'Work underway', cls: 'node-indigo' },
                { title: 'Remaining Balance', sub: 'Balance due', cls: 'node-amber' },
                { title: 'Done', sub: 'Completed', cls: 'node-green' }
            ],
            branchChangeOrder: '<strong>Change Orders &amp; Revisions:</strong> While status is <b>Sent to Client</b> or <b>Signed_Unpaid</b>, you can click <b>Add Change Order</b> to bundle newly added/updated contracted notes into an addendum. In <b>Signed_Unpaid</b>, clicking <b>Add Contract</b> also lets you mark the prior contract <b>VOID</b> and issue a replacement.',
            branchTerminated: '<strong>Termination Branch (Terminated):</strong> At any stage, selecting <b>Terminated</b> opens the Termination Document modal (reason, date/time, and signature), generates a <b>Termination Doc</b> PDF under Contracts, and displays a red termination banner on the project page.',
            colStatus: 'Status',
            colTrigger: 'How It Changes',
            colDesc: 'Meaning & Available Actions',
            autoTag: 'Automatic',
            manualTag: 'Manual',
            bothTag: 'Auto / Manual',
            contractRows: [
                { badge: 'Draft', pill: 'pill-slate', trigger: 'auto', desc: 'Assigned automatically when a new project is created. Add project notes (mark non-contract items as Uncontracted) and click <b>Add Contract</b>.' },
                { badge: 'Sent to Client', pill: 'pill-blue', trigger: 'auto', desc: 'Set automatically when creating a contract with <b>Sign Later with Link</b>. Sends a signing email to the client and lists the contract as <b>Draft Contract</b>. <b>Add Change Order</b> is available.' },
                { badge: 'Signed', pill: 'pill-emerald', trigger: 'both', desc: 'Set automatically when signed in person (<b>Sign Here</b>) or remotely via the email link. Selecting <b>Signed</b> manually opens a signature pad modal to attach a signature to the latest contract.' },
                { badge: 'Signed_Unpaid', pill: 'pill-amber', trigger: 'manual', desc: 'Tracks a signed contract before payment is received. Both <b>Add Contract</b> (with option to VOID the prior contract) and <b>Add Change Order</b> are available.' },
                { badge: 'In-Porgress', pill: 'pill-indigo', trigger: 'manual', desc: 'Indicates on-site work is actively underway with assigned crews.' },
                { badge: 'Remaining Balance', pill: 'pill-amber', trigger: 'manual', desc: 'Indicates work is wrapping up or finished while part of the contract total is still unpaid.' },
                { badge: 'Done', pill: 'pill-green', trigger: 'manual', desc: 'Marks the project fully completed and closed.' },
                { badge: 'Terminated', pill: 'pill-red', trigger: 'manual', desc: 'Requires completing the Termination Document modal (reason + signature). Saves a downloadable Termination Doc PDF.' }
            ],
            docTitle: 'Contract Document Labels',
            docItems: [
                '<b>Draft Contract:</b> Sent to client for remote signing; not yet signed.',
                '<b>Signed Contract:</b> Customer signature has been captured and embedded in the PDF.',
                '<b>Change Order:</b> Additional scope/price addendum linked to new contracted notes.',
                '<b>Void Contract:</b> Superseded contract struck through when replaced.',
                '<b>Termination Doc:</b> Signed termination record attached when a project is terminated.'
            ],
            paymentTitle: '3. Payment Status & Remaining Balance Flow',
            paymentSub: 'Track deposits, partial payments, receipts, and real-time remaining balance independently from work progress.',
            paymentNodes: [
                { title: 'N/A', sub: 'Default initial', cls: 'node-slate' },
                { title: 'Unpaid', sub: 'Awaiting payment', cls: 'node-amber' },
                { title: 'Deposit Paid', sub: 'Auto on Deposit Paid Full', cls: 'node-blue' },
                { title: 'Paid in Full', sub: 'Balance = $0.00', cls: 'node-green' }
            ],
            paymentRows: [
                { badge: 'N/A', pill: 'pill-slate', trigger: 'auto', desc: 'Default payment status when a new project is created.' },
                { badge: 'Unpaid', pill: 'pill-amber', trigger: 'manual', desc: 'Indicates billing has begun and no payments have been received yet.' },
                { badge: 'Deposit Paid', pill: 'pill-blue', trigger: 'both', desc: '<b>Automatically set</b> when you record a payment via <b>+ Add Payment</b> with <b>Deposit Paid Full</b> checked. Can also be set manually by Manager/Admin.' },
                { badge: 'Paid in Full', pill: 'pill-green', trigger: 'manual', desc: 'Set once all payments are collected and <b>Remaining Balance</b> reaches <b>$0.00</b>.' }
            ],
            formulaTitle: 'How Remaining Balance Is Calculated',
            formulaText: 'Remaining Balance = max(0, Total Active Contracts - Sum of All Recorded Payments)',
            formulaNotes: [
                '<b>Multiple Payments Supported:</b> Record as many payments as needed (Cash, Credit Card, Check, Zelle, Bank Transfer) with optional receipt photos or PDFs. Every payment is summed and deducted.',
                '<b>Change Orders Included:</b> Non-void base contracts and change orders are added together. Void contracts are excluded.',
                '<b>Before a Contract Exists:</b> If no active contract exists yet, Remaining Balance estimates from contracted notes only — <b>Uncontracted</b> notes are always excluded.'
            ]
        },
        zh: {
            heroTitle: 'FieldSync 帮助指南：角色工作流、合同与付款状态',
            heroSubtitle: '按角色（管理员 Admin、经理 Manager、员工 Crew）了解操作流程，并掌握合同状态、付款状态及剩余尾款的完整流转规则。',
            roleWorkflowTitle: '1. 按角色划分的工作流程（Admin / Manager / Crew）',
            roleWorkflowSub: '选择下方角色标签或查看全部角色，了解每个角色的完整操作步骤与权限。',
            tabAll: '全部角色',
            tabAdmin: '管理员 (Admin)',
            tabManager: '经理 (Manager)',
            tabCrew: '员工 (Crew)',
            yourRoleBadge: '当前角色',
            roleWorkflows: [
                {
                    key: 'admin',
                    cls: 'role-admin',
                    pill: 'pill-red',
                    badge: 'Admin (管理员)',
                    subtitle: '公司负责人与全局控制台管理员',
                    track: [
                        { title: '创建公司', sub: '生成公司 ID', cls: 'node-red' },
                        { title: '公司品牌设置', sub: 'Logo 与名片', cls: 'node-slate' },
                        { title: '人员审批管理', sub: '角色与启停', cls: 'node-blue' },
                        { title: '指派项目成员', sub: '经理与施工队', cls: 'node-indigo' },
                        { title: '合同与收款', sub: '全局管理', cls: 'node-green' }
                    ],
                    steps: [
                        '<b>注册并创建公司：</b>选择 <b>Admin</b> 角色注册（需填写电子邮箱）。选择<b>创建新公司（首位管理员）</b>获取专属<b>公司 ID</b>（如 <code>CID-XXXXXX</code>），或使用已有公司 ID 加入成为次要管理员。',
                        '<b>配置公司品牌信息：</b>进入 <b>Admin Console → Company Info</b> 设置公司正式名称、Logo 和名片信息（自动用于所有合同 PDF 模板）。',
                        '<b>审批与管理员工：</b>将公司 ID 分享给经理和员工注册。在 <b>Admin Console → People</b>（或 Projects 页的待审批区）中<b>批准/拒绝</b>申请（拒绝后显示为 <b>Deactive</b> 且无法登录），可直接在列表中修改员工角色（<b>Admin / Manager / Crew</b>）、<b>启用/禁用</b>账号，或点击 <b>Reset Password</b> 发送密码重置邮件。',
                        '<b>项目管理与人员分配：</b>可新建项目（<b>+ Add Project</b>）、设置是否允许<b>“施工队可查看合同和付款”</b>、重新分配项目经理以及指派/调整施工队成员。',
                        '<b>全权限合同与付款控制：</b>可打开公司内任意项目，管理备注（切换是否计入合同）、生成合同与变更单、记录多笔付款以及更新项目状态与付款状态。'
                    ],
                    note: '<b>权限总结：</b>拥有本公司所有项目、人员管理、公司信息、合同、收款与备注价格的全部权限。'
                },
                {
                    key: 'manager',
                    cls: 'role-manager',
                    pill: 'pill-blue',
                    badge: 'Manager (经理)',
                    subtitle: '项目负责人 — 项目创建、合同签约、收款与施工队协作',
                    track: [
                        { title: '注册账号', sub: '填写公司 ID', cls: 'node-slate' },
                        { title: '创建项目', sub: '配置员工权限', cls: 'node-blue' },
                        { title: '记录备注', sub: '施工项与价格', cls: 'node-indigo' },
                        { title: '生成合同', sub: '当面/邮件签字', cls: 'node-emerald' },
                        { title: '收款结案', sub: '尾款与完工', cls: 'node-green' }
                    ],
                    steps: [
                        '<b>注册并等待审批：</b>使用电子邮箱和<b>公司 ID</b> 注册 <b>Manager</b> 账号。管理员批准后，可使用<b>用户名或邮箱</b>登录。',
                        '<b>创建项目并指派施工队：</b>在仪表盘点击 <b>+ Add Project</b> 填写项目与客户资料、选择是否开启<b>“施工队可查看合同和付款”</b>，并在 <b>Project Console</b> 中为项目分配员工（Crew）。',
                        '<b>编写备注与报价：</b>进入项目（<code>#work</code>）点击 <b>Add New Notes</b> 记录施工内容、上传照片/视频并填写单项价格。不计入合同的内部备注可勾选 <b>Uncontract Notes</b>（或后续点击<i>移出/加入合同</i>）。',
                        '<b>创建合同与变更单：</b>点击 <b>Add Contract</b> → 核对合同备注（第1步）→ 填写合同信息并预览 PDF（第2步）→ 选择<b>当面签字（Sign Here）</b>或<b>邮件远程签字（Sign Later with Link）</b>。后续增项可使用 <b>Add Change Order</b>，在 <b>Signed_Unpaid</b> 下点击 <b>Add Contract</b> 可作废旧合同并重签。',
                        '<b>记录收款与更新状态：</b>点击 <b>+ Add Payment</b> 添加一笔或多笔付款及收据；勾选 <b>Deposit Paid Full</b> 会自动将付款状态更新为 <b>Deposit Paid</b>。随进度更新项目状态（<code>In-Progress</code> → <code>Remaining Balance</code> → <code>Done</code>，或 <code>Terminated</code>），尾款归零后标记 <b>Paid in Full</b>。'
                    ],
                    note: '<b>权限总结：</b>负责自己名下项目的施工队分配、备注报价、合同/变更单、收款记录和状态更新；不可进入 Admin Console（人员与公司信息管理）。'
                },
                {
                    key: 'crew',
                    cls: 'role-crew',
                    pill: 'pill-emerald',
                    badge: 'Crew (员工)',
                    subtitle: '现场施工人员 — 查看指派项目、现场记录与照片反馈',
                    track: [
                        { title: '注册账号', sub: '填写公司 ID', cls: 'node-slate' },
                        { title: '等待审批', sub: '管理员启用', cls: 'node-blue' },
                        { title: '进入项目', sub: '仅限已指派', cls: 'node-indigo' },
                        { title: '现场备注', sub: '照片与回复', cls: 'node-emerald' }
                    ],
                    steps: [
                        '<b>注册并等待审批：</b>使用电子邮箱和<b>公司 ID</b> 注册 <b>Crew</b> 账号。管理员批准后，可使用<b>用户名或邮箱</b>登录。',
                        '<b>查看被指派的项目：</b>仪表盘仅展示管理员或经理指派给您的项目，点击项目卡片即可进入项目页。',
                        '<b>未开启“施工队可查看合同和付款”时（默认）：</b>合同、付款、剩余尾款和备注价格均<b>隐藏</b>。您可查看不含价格的备注、在备注下回复经理/管理员，并点击 <b>Add New Notes</b> 上传现场进度文字与照片/视频——新增备注会自动锁定为<b>非合同备注（Uncontracted）</b>且无价格字段。',
                        '<b>开启“施工队可查看合同和付款”时：</b>可同时查看该项目的合同 PDF、收款记录、剩余尾款及备注价格，并正常添加备注。',
                        '<b>进度沟通：</b>项目状态与付款状态对员工为只读；请通过备注回复和现场照片/视频向经理和管理员同步施工进展。'
                    ],
                    note: '<b>权限总结：</b>仅可访问被分配的项目；合同/付款可见性及是否可添加合同备注由项目上的<b>“施工队可查看合同和付款”</b>开关决定。'
                }
            ],
            contractTitle: '2. 合同与项目状态流程',
            contractSub: '每个项目从草稿（Draft）开始，依次流转至发送客户、签名、施工与完工。',
            nodes: [
                { title: 'Draft (草稿)', sub: '新建项目默认', cls: 'node-slate' },
                { title: 'Sent to Client', sub: '远程签名自动触发', cls: 'node-blue' },
                { title: 'Signed (已签约)', sub: '签字后自动触发', cls: 'node-emerald' },
                { title: 'Signed_Unpaid', sub: '已签约待付款', cls: 'node-amber' },
                { title: 'In-Progress', sub: '施工进行中', cls: 'node-indigo' },
                { title: 'Remaining Balance', sub: '待结尾款', cls: 'node-amber' },
                { title: 'Done (已完成)', sub: '项目结案', cls: 'node-green' }
            ],
            branchChangeOrder: '<strong>变更单与合同重签：</strong>当状态为 <b>Sent to Client</b> 或 <b>Signed_Unpaid</b> 时，可点击 <b>Add Change Order</b> 将新增或修改的合同备注生成变更单。在 <b>Signed_Unpaid</b> 状态下，点击 <b>Add Contract</b> 还可将旧合同标记为 <b>VOID（作废）</b> 并创建新合同。',
            branchTerminated: '<strong>终止分支（Terminated）：</strong>任何阶段手动切换为 <b>Terminated</b> 都会弹出终止协议窗口（填写原因、日期时间与签名），在合同列表生成可下载的 <b>Termination Doc</b> PDF 并在页面顶部显示红色终止提示。',
            colStatus: '状态',
            colTrigger: '变更方式',
            colDesc: '说明与可执行操作',
            autoTag: '自动',
            manualTag: '手动',
            bothTag: '自动 / 手动',
            contractRows: [
                { badge: 'Draft', pill: 'pill-slate', trigger: 'auto', desc: '创建新项目时的默认状态。可添加项目备注（非合同项请勾选 Uncontract Notes），并点击 <b>Add Contract</b> 生成合同。' },
                { badge: 'Sent to Client', pill: 'pill-blue', trigger: 'auto', desc: '创建合同时选择 <b>Sign Later with Link</b> 后自动进入此状态。系统向客户发送签名邮件，合同显示为 <b>Draft Contract</b>，此时可添加变更单。' },
                { badge: 'Signed', pill: 'pill-emerald', trigger: 'both', desc: '当面签字（<b>Sign Here</b>）或客户通过邮件链接完成远程签字后自动更新为 Signed；手动切换为 Signed 会弹出签字窗口绑定最新合同。' },
                { badge: 'Signed_Unpaid', pill: 'pill-amber', trigger: 'manual', desc: '用于标记已签约但尚未付款的项目。支持 <b>Add Contract</b>（可作废旧合同）与 <b>Add Change Order</b>。' },
                { badge: 'In-Porgress', pill: 'pill-indigo', trigger: 'manual', desc: '表示施工队正在现场进行施工。' },
                { badge: 'Remaining Balance', pill: 'pill-amber', trigger: 'manual', desc: '表示工程接近或已经完成，但仍有尾款尚未结清。' },
                { badge: 'Done', pill: 'pill-green', trigger: 'manual', desc: '项目与所有合同、付款全部完成。' },
                { badge: 'Terminated', pill: 'pill-red', trigger: 'manual', desc: '需填写终止原因并签字确认，系统自动保存可下载的终止协议 PDF。' }
            ],
            docTitle: '合同文档类型说明',
            docItems: [
                '<b>Draft Contract（草稿合同）：</b>已发送远程签名链接，客户尚未签署。',
                '<b>Signed Contract（已签署合同）：</b>客户已完成签名并嵌入 PDF。',
                '<b>Change Order（变更单）：</b>基于最新合同之后新增/修改的合同备注生成的补充协议。',
                '<b>Void Contract（作废合同）：</b>被新合同替换后标记为作废的旧合同。',
                '<b>Termination Doc（终止协议）：</b>项目终止时生成的带签名 PDF 文件。'
            ],
            paymentTitle: '3. 付款状态与剩余尾款流程',
            paymentSub: '独立跟踪定金、多笔收款、收据凭证以及实时剩余尾款。',
            paymentNodes: [
                { title: 'N/A', sub: '初始默认', cls: 'node-slate' },
                { title: 'Unpaid (未付款)', sub: '等待收款', cls: 'node-amber' },
                { title: 'Deposit Paid', sub: '勾选定金付清自动切换', cls: 'node-blue' },
                { title: 'Paid in Full', sub: '尾款 = $0.00', cls: 'node-green' }
            ],
            paymentRows: [
                { badge: 'N/A', pill: 'pill-slate', trigger: 'auto', desc: '新项目创建时的默认付款状态。' },
                { badge: 'Unpaid', pill: 'pill-amber', trigger: 'manual', desc: '合同已就绪但尚未收到任何款项。' },
                { badge: 'Deposit Paid', pill: 'pill-blue', trigger: 'both', desc: '通过 <b>+ Add Payment</b> 记录付款并勾选 <b>Deposit Paid Full</b> 时<b>自动切换</b>为 Deposit Paid；经理或管理员也可手动设置。' },
                { badge: 'Paid in Full', pill: 'pill-green', trigger: 'manual', desc: '所有款项收齐且 <b>Remaining Balance</b> 归零后手动标记为已全额付款。' }
            ],
            formulaTitle: '剩余尾款（Remaining Balance）计算规则',
            formulaText: 'Remaining Balance = max(0, 所有有效合同总额 - 所有已记录付款总额)',
            formulaNotes: [
                '<b>支持多笔付款：</b>可添加任意笔数的收款（现金、信用卡、支票、Zelle、银行转账）并上传收据图片/PDF，所有付款会自动累计扣除。',
                '<b>包含变更单：</b>所有未作废（non-void）的主合同与变更单金额会自动相加；作废合同不计入。',
                '<b>尚无合同时：</b>若项目尚未生成有效合同，则按合同备注金额估算，标记为 <b>Uncontracted</b> 的备注始终不计入。'
            ]
        },
        es: {
            heroTitle: 'Guía de Ayuda FieldSync: Flujos por Rol, Contratos y Pagos',
            heroSubtitle: 'Flujos paso a paso para Admin, Manager y Crew, además de cómo funcionan los estados de contrato, pagos y saldo pendiente.',
            roleWorkflowTitle: '1. Flujo de Trabajo por Rol (Admin, Manager, Crew)',
            roleWorkflowSub: 'Seleccione un rol abajo o vea los tres para conocer los pasos y permisos exactos de cada rol.',
            tabAll: 'Todos los Roles',
            tabAdmin: 'Admin',
            tabManager: 'Manager',
            tabCrew: 'Crew',
            yourRoleBadge: 'Tu Rol',
            roleWorkflows: [
                {
                    key: 'admin',
                    cls: 'role-admin',
                    pill: 'pill-red',
                    badge: 'Admin',
                    subtitle: 'Propietario de Empresa y Administrador Total',
                    track: [
                        { title: 'Crear Empresa', sub: 'Obtener Company ID', cls: 'node-red' },
                        { title: 'Marca Empresa', sub: 'Logo y Tarjeta', cls: 'node-slate' },
                        { title: 'Gestionar Equipo', sub: 'Aprobar y Roles', cls: 'node-blue' },
                        { title: 'Asignar Obras', sub: 'Managers y Crews', cls: 'node-indigo' },
                        { title: 'Contratos y Pagos', sub: 'Control Total', cls: 'node-green' }
                    ],
                    steps: [
                        '<b>Registro y Creación de Empresa:</b> Regístrese como <b>Admin</b> (correo obligatorio). Elija <b>Crear Nueva Empresa</b> para obtener su <b>Company ID</b> (<code>CID-XXXXXX</code>) o únase como segundo Admin.',
                        '<b>Configurar Marca de Empresa:</b> En <b>Admin Console → Company Info</b> suba el logotipo, nombre oficial y tarjeta de empresa para los PDF de contratos.',
                        '<b>Aprobar y Administrar Personal:</b> Comparta su Company ID. En <b>Admin Console → People</b> puede <b>Aprobar/Denegar</b> registros, cambiar el rol de cualquier empleado (<b>Admin / Manager / Crew</b>), <b>Activar/Desactivar</b> cuentas o enviar correos de <b>Reset Password</b>.',
                        '<b>Supervisar Proyectos y Asignaciones:</b> Cree proyectos (<b>+ Add Project</b>), active o desactive <b>"Crews can view contract and payment"</b>, reasigne gerentes y asigne cuadrillas.',
                        '<b>Control Completo de Contratos y Pagos:</b> Acceso total a notas, precios, contratos, órdenes de cambio, pagos y estados de proyecto y pago.'
                    ],
                    note: '<b>Resumen de Permisos:</b> Acceso completo a todos los proyectos, personal, marca, contratos, pagos y precios de la empresa.'
                },
                {
                    key: 'manager',
                    cls: 'role-manager',
                    pill: 'pill-blue',
                    badge: 'Manager',
                    subtitle: 'Líder de Proyecto — Obras, Contratos, Pagos y Coordinación',
                    track: [
                        { title: 'Registrarse', sub: 'Con Company ID', cls: 'node-slate' },
                        { title: 'Crear Proyecto', sub: 'Acceso de Crew', cls: 'node-blue' },
                        { title: 'Notas y Precios', sub: 'Alcance de Obra', cls: 'node-indigo' },
                        { title: 'Crear Contrato', sub: 'Firmar / Enlace', cls: 'node-emerald' },
                        { title: 'Pagos y Cierre', sub: 'Saldo y Done', cls: 'node-green' }
                    ],
                    steps: [
                        '<b>Registro y Aprobación:</b> Regístrese como <b>Manager</b> con su correo y <b>Company ID</b>. Tras la aprobación del Admin, inicie sesión con <b>Usuario o Correo</b>.',
                        '<b>Crear Proyectos y Asignar Crews:</b> Use <b>+ Add Project</b>, configure si los crews pueden ver contratos y pagos, y asigne cuadrillas desde <b>Project Console</b>.',
                        '<b>Notas y Precios por Ítem:</b> En el proyecto (<code>#work</code>), use <b>Add New Notes</b> con descripción, fotos/videos y precios; marque <b>Uncontract Notes</b> para notas internas.',
                        '<b>Contratos y Órdenes de Cambio:</b> Use <b>Add Contract</b> → revise notas contractuales → previsualice PDF → <b>Sign Here</b> o <b>Sign Later with Link</b>. Use <b>Add Change Order</b> para trabajos adicionales.',
                        '<b>Registrar Pagos y Completar:</b> Use <b>+ Add Payment</b> (con <b>Deposit Paid Full</b> para cambiar automáticamente a <b>Deposit Paid</b>), actualice el estado del proyecto hasta <b>Done</b> y marque <b>Paid in Full</b> cuando el saldo sea <code>$0.00</code>.'
                    ],
                    note: '<b>Resumen de Permisos:</b> Gestiona sus proyectos, asignación de cuadrillas, notas, contratos, pagos y estados. No tiene acceso a Admin Console.'
                },
                {
                    key: 'crew',
                    cls: 'role-crew',
                    pill: 'pill-emerald',
                    badge: 'Crew',
                    subtitle: 'Equipo de Campo — Proyectos Asignados, Notas y Fotos',
                    track: [
                        { title: 'Registrarse', sub: 'Con Company ID', cls: 'node-slate' },
                        { title: 'Aprobación Admin', sub: 'Cuenta Activa', cls: 'node-blue' },
                        { title: 'Abrir Proyecto', sub: 'Solo Asignados', cls: 'node-indigo' },
                        { title: 'Notas de Campo', sub: 'Fotos y Respuestas', cls: 'node-emerald' }
                    ],
                    steps: [
                        '<b>Registro y Aprobación:</b> Regístrese como <b>Crew</b> con su correo y <b>Company ID</b>. Una vez aprobado por el Admin, inicie sesión con <b>Usuario o Correo</b>.',
                        '<b>Ver Proyectos Asignados:</b> El panel muestra únicamente los proyectos asignados a usted.',
                        '<b>Con "Crews can view contract and payment" DESACTIVADO (por defecto):</b> Contratos, pagos, saldo pendiente y precios de notas permanecen <b>ocultos</b>. Puede leer notas sin precios, responder mensajes y subir notas de campo/fotos que se guardan automáticamente como <b>Uncontracted</b> sin precio.',
                        '<b>Con "Crews can view contract and payment" ACTIVADO:</b> También puede ver contratos, pagos, saldo pendiente y precios de notas en ese proyecto.',
                        '<b>Seguimiento:</b> Los estados de proyecto y pago son de solo lectura para Crew; utilice notas y fotos para reportar avances.'
                    ],
                    note: '<b>Resumen de Permisos:</b> Solo ve proyectos asignados; la visibilidad financiera depende de la opción <b>"Crews can view contract and payment"</b> de cada proyecto.'
                }
            ],
            contractTitle: '2. Flujo de Estado del Proyecto y Contrato',
            contractSub: 'Cada proyecto comienza en Borrador (Draft) y avanza por envío, firma del cliente, ejecución y finalización.',
            nodes: [
                { title: 'Draft', sub: 'Proyecto inicial', cls: 'node-slate' },
                { title: 'Sent to Client', sub: 'Auto (Firmar Luego)', cls: 'node-blue' },
                { title: 'Signed', sub: 'Auto al firmar', cls: 'node-emerald' },
                { title: 'Signed_Unpaid', sub: 'Pendiente de pago', cls: 'node-amber' },
                { title: 'In-Progress', sub: 'Obra en curso', cls: 'node-indigo' },
                { title: 'Remaining Balance', sub: 'Saldo pendiente', cls: 'node-amber' },
                { title: 'Done', sub: 'Completado', cls: 'node-green' }
            ],
            branchChangeOrder: '<strong>Órdenes de Cambio y Revisiones:</strong> En estado <b>Sent to Client</b> o <b>Signed_Unpaid</b> puede usar <b>Add Change Order</b> para nuevas notas contractuales. En <b>Signed_Unpaid</b>, <b>Add Contract</b> también permite anular (<b>VOID</b>) el contrato anterior y crear uno nuevo.',
            branchTerminated: '<strong>Rama de Terminación (Terminated):</strong> Seleccionar <b>Terminated</b> abre el formulario de terminación (motivo, fecha/hora y firma), genera un PDF de <b>Termination Doc</b> y muestra un aviso rojo en el proyecto.',
            colStatus: 'Estado',
            colTrigger: 'Cambio',
            colDesc: 'Significado y Acciones Disponibles',
            autoTag: 'Automático',
            manualTag: 'Manual',
            bothTag: 'Auto / Manual',
            contractRows: [
                { badge: 'Draft', pill: 'pill-slate', trigger: 'auto', desc: 'Estado inicial al crear un proyecto. Agregue notas y haga clic en <b>Add Contract</b>.' },
                { badge: 'Sent to Client', pill: 'pill-blue', trigger: 'auto', desc: 'Se asigna automáticamente al elegir <b>Sign Later with Link</b>. Envía un enlace por correo al cliente y muestra el contrato como <b>Draft Contract</b>.' },
                { badge: 'Signed', pill: 'pill-emerald', trigger: 'both', desc: 'Se asigna automáticamente al firmar en persona o por correo. Al elegirlo manualmente se abre el panel de firma.' },
                { badge: 'Signed_Unpaid', pill: 'pill-amber', trigger: 'manual', desc: 'Contrato firmado pendiente de pago. Permite <b>Add Contract</b> (con opción de anular el anterior) y <b>Add Change Order</b>.' },
                { badge: 'In-Porgress', pill: 'pill-indigo', trigger: 'manual', desc: 'Trabajo activo en sitio con el personal asignado.' },
                { badge: 'Remaining Balance', pill: 'pill-amber', trigger: 'manual', desc: 'Trabajo casi listo o terminado con saldo todavía pendiente.' },
                { badge: 'Done', pill: 'pill-green', trigger: 'manual', desc: 'Proyecto finalizado por completo.' },
                { badge: 'Terminated', pill: 'pill-red', trigger: 'manual', desc: 'Requiere motivo y firma; guarda un documento PDF de terminación.' }
            ],
            docTitle: 'Etiquetas de Documentos de Contrato',
            docItems: [
                '<b>Draft Contract:</b> Enviado para firma remota; aún sin firmar.',
                '<b>Signed Contract:</b> Firmado por el cliente con firma incrustada en el PDF.',
                '<b>Change Order:</b> Anexo adicional con nuevas notas contractuales.',
                '<b>Void Contract:</b> Contrato anterior anulado al emitir un reemplazo.',
                '<b>Termination Doc:</b> Registro firmado de terminación del proyecto.'
            ],
            paymentTitle: '3. Flujo de Estado de Pago y Saldo Pendiente',
            paymentSub: 'Registre depósitos, pagos parciales, recibos y consulte el saldo pendiente en tiempo real.',
            paymentNodes: [
                { title: 'N/A', sub: 'Inicial', cls: 'node-slate' },
                { title: 'Unpaid', sub: 'Sin pagar', cls: 'node-amber' },
                { title: 'Deposit Paid', sub: 'Auto con Depósito Completo', cls: 'node-blue' },
                { title: 'Paid in Full', sub: 'Saldo = $0.00', cls: 'node-green' }
            ],
            paymentRows: [
                { badge: 'N/A', pill: 'pill-slate', trigger: 'auto', desc: 'Estado de pago por defecto al crear un proyecto.' },
                { badge: 'Unpaid', pill: 'pill-amber', trigger: 'manual', desc: 'Esperando el primer pago del cliente.' },
                { badge: 'Deposit Paid', pill: 'pill-blue', trigger: 'both', desc: 'Se asigna <b>automáticamente</b> al registrar un pago con <b>Deposit Paid Full</b> marcado, o manualmente por Gerente/Admin.' },
                { badge: 'Paid in Full', pill: 'pill-green', trigger: 'manual', desc: 'Marque cuando todos los pagos se reciban y el saldo pendiente sea <b>$0.00</b>.' }
            ],
            formulaTitle: 'Cálculo del Saldo Pendiente (Remaining Balance)',
            formulaText: 'Saldo Pendiente = max(0, Total de Contratos Activos - Suma de Todos los Pagos)',
            formulaNotes: [
                '<b>Múltiples Pagos:</b> Puede agregar todos los pagos necesarios (Efectivo, Tarjeta, Cheque, Zelle, Transferencia) con fotos o PDFs de recibos.',
                '<b>Órdenes de Cambio Incluidas:</b> Suma contratos activos y órdenes de cambio; excluye contratos anulados (VOID).',
                '<b>Antes del Contrato:</b> Si aún no hay contrato activo, calcula con las notas contractuales y excluye las notas <b>Uncontracted</b>.'
            ]
        }
    };

    const c = copy[lang] || copy.en;

    const renderTrigger = (trigger) => {
        if (trigger === 'auto') return `<span class="trigger-tag trigger-auto">${c.autoTag}</span>`;
        if (trigger === 'both') return `<span class="trigger-tag trigger-both">${c.bothTag}</span>`;
        return `<span class="trigger-tag trigger-manual">${c.manualTag}</span>`;
    };

    const renderFlowTrack = (nodes) => nodes.map((n, idx) => `
        <div class="flow-node ${n.cls}">
            <span class="flow-node-title">${n.title}</span>
            <span class="flow-node-sub">${n.sub}</span>
        </div>
        ${idx < nodes.length - 1 ? '<span class="flow-arrow">→</span>' : ''}
    `).join('');

    const visibleRoles = currentHelpRoleFilter === 'all'
        ? c.roleWorkflows
        : c.roleWorkflows.filter(rw => rw.key === currentHelpRoleFilter);

    container.innerHTML = `
        <div class="help-hero">
            <h2>${c.heroTitle}</h2>
            <p>${c.heroSubtitle}</p>
        </div>

        <div class="help-card" id="help-role-workflows-section">
            <h3>👥 ${c.roleWorkflowTitle}</h3>
            <p class="help-subtitle">${c.roleWorkflowSub}</p>

            <div class="help-role-tabs">
                <button type="button" class="help-role-tab ${currentHelpRoleFilter === 'all' ? 'active' : ''}" onclick="setHelpRoleFilter('all')">${c.tabAll}</button>
                <button type="button" class="help-role-tab ${currentHelpRoleFilter === 'admin' ? 'active' : ''}" onclick="setHelpRoleFilter('admin')">${c.tabAdmin}</button>
                <button type="button" class="help-role-tab ${currentHelpRoleFilter === 'manager' ? 'active' : ''}" onclick="setHelpRoleFilter('manager')">${c.tabManager}</button>
                <button type="button" class="help-role-tab ${currentHelpRoleFilter === 'crew' ? 'active' : ''}" onclick="setHelpRoleFilter('crew')">${c.tabCrew}</button>
            </div>

            <div class="role-workflow-grid">
                ${visibleRoles.map(rw => `
                    <div class="role-workflow-card ${rw.cls}" id="help-role-card-${rw.key}">
                        <div class="role-workflow-header">
                            <div class="role-workflow-title">
                                <span class="status-pill ${rw.pill}">${rw.badge}</span>
                                <span>${rw.subtitle}</span>
                            </div>
                            ${loggedInRole === rw.key ? `<span class="trigger-tag trigger-both">${c.yourRoleBadge}</span>` : ''}
                        </div>
                        <div class="role-workflow-body">
                            <div class="flow-track" style="margin-bottom: 12px; padding: 12px;">
                                ${renderFlowTrack(rw.track)}
                            </div>
                            <ol class="role-steps-list">
                                ${rw.steps.map((step, i) => `
                                    <li>
                                        <span class="role-step-num">${i + 1}</span>
                                        <div>${step}</div>
                                    </li>
                                `).join('')}
                            </ol>
                            <div class="role-summary-box">${rw.note}</div>
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>

        <div class="help-card">
            <h3>📄 ${c.contractTitle}</h3>
            <p class="help-subtitle">${c.contractSub}</p>

            <div class="flow-track" id="help-contract-flow-diagram">
                ${renderFlowTrack(c.nodes)}
            </div>

            <div class="flow-branch-row">
                <div class="flow-branch-box branch-blue">${c.branchChangeOrder}</div>
                <div class="flow-branch-box branch-red">${c.branchTerminated}</div>
            </div>

            <div class="help-table-wrap">
                <table class="help-table">
                    <thead>
                        <tr>
                            <th style="width: 170px;">${c.colStatus}</th>
                            <th style="width: 130px;">${c.colTrigger}</th>
                            <th>${c.colDesc}</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${c.contractRows.map(r => `
                            <tr>
                                <td><span class="status-pill ${r.pill}">${r.badge}</span></td>
                                <td>${renderTrigger(r.trigger)}</td>
                                <td>${r.desc}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>

            <div style="margin-top: 18px; padding: 14px 16px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;">
                <div style="font-weight: 700; font-size: 14px; color: #0f172a; margin-bottom: 8px;">${c.docTitle}</div>
                <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #334155; display: flex; flex-direction: column; gap: 5px;">
                    ${c.docItems.map(item => `<li>${item}</li>`).join('')}
                </ul>
            </div>
        </div>

        <div class="help-card">
            <h3>💳 ${c.paymentTitle}</h3>
            <p class="help-subtitle">${c.paymentSub}</p>

            <div class="flow-track" id="help-payment-flow-diagram">
                ${renderFlowTrack(c.paymentNodes)}
            </div>

            <div class="help-table-wrap">
                <table class="help-table">
                    <thead>
                        <tr>
                            <th style="width: 170px;">${c.colStatus}</th>
                            <th style="width: 130px;">${c.colTrigger}</th>
                            <th>${c.colDesc}</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${c.paymentRows.map(r => `
                            <tr>
                                <td><span class="status-pill ${r.pill}">${r.badge}</span></td>
                                <td>${renderTrigger(r.trigger)}</td>
                                <td>${r.desc}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>

            <div style="margin-top: 20px;">
                <div style="font-weight: 700; font-size: 15px; color: #0f172a;">${c.formulaTitle}</div>
                <div class="formula-box">${c.formulaText}</div>
                <ul style="margin: 0; padding-left: 18px; font-size: 13.5px; color: #334155; display: flex; flex-direction: column; gap: 6px;">
                    ${c.formulaNotes.map(note => `<li>${note}</li>`).join('')}
                </ul>
            </div>
        </div>
    `;
}

// Updated Login function to "redirect"
async function login(event) {
    return withButtonLock(event, async () => {
        const user = document.getElementById('user').value.trim();
        const pass = document.getElementById('pass').value;

        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: user, password: pass})
        });

        if (res.ok) {
            const result = await res.json();
            sessionStorage.setItem('username', result.username);
            sessionStorage.setItem('fullname', result.fullname);
            sessionStorage.setItem('company', result.company);
            sessionStorage.setItem('role', result.role);
            sessionStorage.setItem('companyId', result.companyId || '');
            sessionStorage.setItem('companyOfficialName', result.companyOfficialName || "FieldSync Draft");
            sessionStorage.setItem('companyLogo', result.companyLogo || "./logo.JPG");
            sessionStorage.setItem('companyNameCard', result.companyNameCard || "");
            updateHeaderBranding();
            navigate('dashboard');
        } else {
            const errorData = await res.json().catch(() => ({}));
            alert(errorData.message || "Login failed");
        }
    });
}

// Fetch and display folders
async function loadFolders() {
    const username = sessionStorage.getItem('username');
    const res = await fetch(`/api/folders?username=${username}`);
    const folders = await res.json();

    const statusOrder = {
        'draft': 0,
        'in-porgress': 1,
        'sent to client': 2,
        'signed': 3,
        'signed_unpaid': 4,
        'terminated': 5,
        'remaining balance': 6,
        'done': 7
    };
    folders.sort((a, b) => {
        const orderA = statusOrder[(a.status || 'Draft').toLowerCase()] ?? 99;
        const orderB = statusOrder[(b.status || 'Draft').toLowerCase()] ?? 99;
        return orderA - orderB;
    });

    const container = document.getElementById('folder-container');
    container.innerHTML = '';

    folders.forEach(f => {
        const div = document.createElement('div');
        div.className = 'folder-card';

        div.innerHTML = `<strong>📁 ${f.name}</strong> <span style="font-size: 11px; margin-left: 8px; padding: 2px 6px; border-radius: 4px; background: #e2e8f0; font-weight: bold; color: #475569;">${f.status || 'Draft'}</span>`;

        // This is the trigger that "redirects" you
        div.onclick = () => openFolder(f.id, f.name);

        container.appendChild(div);
    });
}
// Save the new project and go back
async function saveNewProject(event) {
    return withButtonLock(event, async () => {
        const projectName = document.getElementById('project-name').value.trim();
        const workingAddress = document.getElementById('working-address').value.trim();
        const customerName = document.getElementById('customer-name').value.trim();
        const customerPhone = document.getElementById('customer-phone').value.trim();
        const customerBillingAddress = document.getElementById('customer-billing').value.trim();
        const customerEmail = document.getElementById('customer-email').value.trim();
        const crewsViewContractPayment = document.getElementById('crews-view-contract-payment').checked;

        if (!projectName || !workingAddress || !customerName || !customerPhone || !customerBillingAddress) {
            return alert("Please fill in all mandatory fields (*)");
        }

        const username = sessionStorage.getItem('username');

        const res = await fetch('/api/add-folder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                username, 
                projectName, 
                workingAddress, 
                customerName, 
                customerPhone, 
                customerBillingAddress, 
                customerEmail,
                crewsViewContractPayment
            })
        });

        if (res.ok) {
            document.getElementById('project-name').value = '';
            document.getElementById('working-address').value = '';
            document.getElementById('customer-name').value = '';
            document.getElementById('customer-phone').value = '';
            document.getElementById('customer-billing').value = '';
            document.getElementById('customer-email').value = '';
            document.getElementById('crews-view-contract-payment').checked = false;
            navigate('dashboard');
        } else {
            const err = await res.json().catch(() => ({}));
            alert(err.message || "Failed to create project");
        }
    });
}

// Called when a folder card is clicked
async function openFolder(folderId, folderName) {
    if (currentFolder && String(currentFolder.id) !== String(folderId)) {
        currentFolder = null;
    }
    // 1. Store the current folder context
    currentFolderId = folderId;

    // 2. Update the header on the Work View page
    const title = document.getElementById('folder-title');
    if (title) title.innerText = `Project: ${folderName}`;

    // 3. Trigger the navigation
    navigate('work');

    // 4. Load notes/contracts/status
    await loadWorkData();
}

async function saveNote(event) {
    return withButtonLock(event, async () => {
        const content = document.getElementById('note-text').value;
        const canView = canCurrentUserViewContractPayment(currentFolder);
        const priceEl = document.getElementById('note-price');
        const price = canView ? (priceEl ? priceEl.value.trim() : '') : '';
        const uncontractEl = document.getElementById('note-uncontract');
        const uncontract = canView ? (uncontractEl ? uncontractEl.checked : false) : true;
        const username = sessionStorage.getItem('username');

        if (!content && notePhotosData.length === 0) return alert("Note content or photos cannot be empty");

        const res = await fetch('/api/add-note', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: username,
                folderId: currentFolderId,
                noteContent: content,
                price: price || null,
                uncontract: uncontract,
                photos: notePhotosData
            })
        });

        if (res.ok) {
            document.getElementById('note-text').value = ''; // Clear input
            if (priceEl) priceEl.value = ''; // Clear input
            if (uncontractEl) uncontractEl.checked = !canView;
            const previewContainer = document.getElementById('note-photos-preview-container');
            if (previewContainer) previewContainer.innerHTML = '';
            notePhotosData = [];
            navigate('work');
            loadWorkData();
        } else {
            const err = await res.json().catch(() => ({}));
            alert(err.message || "Failed to save note");
        }
    });
}

async function loadNotes(forceFetch = false) {
    const username = sessionStorage.getItem('username');
    // Fetch folder to get the latest notes for the current folder
    let folder = (!forceFetch && currentFolder && String(currentFolder.id) === String(currentFolderId)) ? currentFolder : null;
    if (!folder) {
        if (currentFolderId) {
            const directRes = await fetch(`/api/folder?id=${currentFolderId}&username=${encodeURIComponent(username || '')}`);
            if (directRes.ok) {
                const data = await directRes.json();
                folder = data.folder;
                currentFolder = folder;
            }
        }
        if (!folder) {
            const res = await fetch(`/api/folders?username=${username}`);
            const folders = await res.json().catch(() => []);
            folder = folders.find(f => String(f.id) === String(currentFolderId));
            if (folder) currentFolder = folder;
        }
    }
    const container = document.getElementById('notes-list');
    const canViewFinancials = canCurrentUserViewContractPayment(folder);

    if (folder && folder.notes && folder.notes.length > 0) {
        container.innerHTML = folder.notes.map(note => {
            const noteIdStr = String(note.id);
            const replies = Array.isArray(note.replies) ? note.replies : [];
            const replyCount = replies.length;
            const replyBadgeText = replyCount > 0 ? ` (${replyCount})` : '';

            return `
            <div style="border-bottom: 1px solid #ddd; padding: 15px 10px; margin-bottom: 10px; background: #fafafa; border-radius: 6px;">
                <p style="margin: 0 0 8px 0; font-size: 15px; font-weight: 500;">
                    ${escapeHtml(note.content)}
                    ${(canViewFinancials && note.price) ? `<span style="margin-left: 10px; font-size: 12px; padding: 2px 6px; background: #e0f2fe; color: #0369a1; border-radius: 4px; font-weight: bold; white-space: nowrap;">$${note.price}</span>` : ''}
                    ${isNoteUncontracted(note) ? `<span style="margin-left: 8px; font-size: 10px; padding: 2px 6px; background: #f1f5f9; color: #475569; border-radius: 4px; font-weight: bold; white-space: nowrap;">${t('uncontracted_badge', 'Uncontracted')}</span>` : ''}
                </p>
                ${note.photos && note.photos.length > 0 ? `
                    <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 10px;">
                        ${note.photos.map(photo => {
                            if (photo.startsWith('data:video/')) {
                                return `<video src="${photo}" controls style="max-width: 250px; max-height: 150px; border-radius: 4px; border: 1px solid #ddd;"></video>`;
                            } else {
                                return `<img src="${photo}" style="max-width: 120px; max-height: 120px; object-fit: cover; border-radius: 4px; cursor: pointer; border: 1px solid #ddd;" onclick="viewFullImage('${photo}')">`;
                            }
                        }).join('')}
                    </div>
                ` : ''}
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <small style="color: #888;">${escapeHtml(note.date)}</small>
                    <div style="display: flex; gap: 8px; align-items: center;">
                        ${(sessionStorage.getItem('role') === 'admin' || sessionStorage.getItem('role') === 'manager' || sessionStorage.getItem('role') === 'super admin') ? `
                            <button onclick="toggleNoteUncontract('${noteIdStr}', event)" style="padding: 3px 8px; font-size: 11.5px; background: ${isNoteUncontracted(note) ? '#f0fdf4' : '#f8fafc'}; border: 1px solid ${isNoteUncontracted(note) ? '#86efac' : '#cbd5e1'}; color: ${isNoteUncontracted(note) ? '#166534' : '#475569'}; border-radius: 4px; cursor: pointer; font-weight: 500;">
                                ${isNoteUncontracted(note) ? '✓ ' + t('include_in_contract', 'Include in Contract') : '⊘ ' + t('exclude_from_contract', 'Exclude from Contract')}
                            </button>
                        ` : ''}
                        <button onclick="toggleReplyForm('${noteIdStr}')" style="padding: 3px 10px; font-size: 12px; background: white; border: 1px solid var(--border-blue); color: var(--brand-blue); border-radius: 4px; cursor: pointer; font-weight: 500;">
                            💬 ${t('reply', 'Reply')}${replyBadgeText}
                        </button>
                    </div>
                </div>
                
                <!-- Replies Thread -->
                <div id="replies-container-${noteIdStr}" style="margin-left: 15px; border-left: 3px solid #cbd5e1; padding-left: 12px; margin-top: 10px; display: flex; flex-direction: column; gap: 8px;">
                    ${replies.map(reply => {
                        const roleBadgeColor = (reply.role === 'admin' || reply.role === 'super admin') 
                            ? 'background: #fef2f2; color: #991b1b; border: 1px solid #fecaca;'
                            : (reply.role === 'manager' 
                                ? 'background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;' 
                                : 'background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0;');
                        const roleLabel = t(reply.role || 'crew', reply.role || 'crew');
                        return `
                        <div style="background: white; padding: 10px 12px; border-radius: 6px; border: 1px solid #e2e8f0; font-size: 13.5px; box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                                <div style="display: flex; align-items: center; gap: 6px;">
                                    <strong style="color: #334155;">${escapeHtml(reply.fullname || reply.username)}</strong>
                                    <span style="font-size: 11px; padding: 1px 6px; border-radius: 4px; font-weight: 600; ${roleBadgeColor}">
                                        ${escapeHtml(roleLabel)}
                                    </span>
                                </div>
                                <small style="color: #94a3b8; font-size: 11.5px;">${escapeHtml(reply.date)}</small>
                            </div>
                            <p style="margin: 0; color: #1e293b; line-height: 1.4; word-break: break-word;">${escapeHtml(reply.content)}</p>
                        </div>
                        `;
                    }).join('')}
                </div>
                
                <!-- Inline Reply Form -->
                <div id="reply-form-${noteIdStr}" style="display: none; margin-left: 15px; margin-top: 10px; gap: 8px; align-items: center;">
                    <input type="text" id="reply-input-${noteIdStr}" placeholder="${t('write_a_reply', 'Write a reply...')}" 
                        onkeydown="if(event.key==='Enter'){event.preventDefault(); submitReply('${noteIdStr}', event);}" 
                        style="flex: 1; padding: 7px 12px; font-size: 13px; border-radius: 6px; border: 1px solid var(--border-blue); outline: none;">
                    <button onclick="submitReply('${noteIdStr}', event)" class="btn-primary" style="padding: 7px 14px; font-size: 13px; border-radius: 6px;">
                        ${t('send', 'Send')}
                    </button>
                    <button onclick="toggleReplyForm('${noteIdStr}')" style="padding: 7px 12px; font-size: 13px; border-radius: 6px; background: transparent; border: 1px solid #cbd5e1; color: #64748b; cursor: pointer;">
                        ${t('cancel', 'Cancel')}
                    </button>
                </div>
            </div>
            `;
        }).join('');
    } else {
        container.innerHTML = `<p>${t('no_notes_found', 'No notes found for this project.')}</p>`;
    }
}

async function loadContracts() {
    const username = sessionStorage.getItem('username');
    let folder = (currentFolder && String(currentFolder.id) === String(currentFolderId)) ? currentFolder : null;
    if (!folder) {
        const res = await fetch(`/api/folders?username=${username}`);
        const folders = await res.json().catch(() => []);
        folder = folders.find(f => String(f.id) === String(currentFolderId));
        if (!folder && currentFolderId) {
            const directRes = await fetch(`/api/folder?id=${currentFolderId}&username=${encodeURIComponent(username || '')}`);
            if (directRes.ok) {
                const data = await directRes.json();
                folder = data.folder;
            }
        }
    }
    const container = document.getElementById('contracts-list');

    let itemsToRender = [];
    if (folder) {
        if (folder.contracts) {
            folder.contracts.forEach(c => {
                let type = '';
                let key = '';
                if (c.void) {
                    type = 'Void Contract';
                    key = 'void_contract';
                } else if (c.isChangeOrder) {
                    type = 'Change Order';
                    key = 'change_order';
                } else if (c.signature) {
                    type = 'Signed Contract';
                    key = 'signed_contract';
                } else {
                    type = 'Draft Contract';
                    key = 'draft_contract';
                }
                itemsToRender.push({
                    id: c.id,
                    type: type,
                    translationKey: key,
                    date: c.date,
                    isContract: true
                });
            });
        }
        if ((folder.status === 'Terminated' || folder.terminationDoc) && folder.terminationDoc) {
            itemsToRender.push({
                id: 'term-doc',
                type: 'Termination Doc',
                translationKey: 'termination_doc',
                date: folder.terminationDoc.dateTime || folder.terminationDoc.date || '',
                isContract: false
            });
        }
    }

    if (itemsToRender.length > 0) {
        container.innerHTML = itemsToRender.map(item => {
            const isVoid = item.type === 'Void Contract';
            const labelText = t(item.translationKey) || item.type;
            
            let labelSpan = '';
            let pdfUrl = '';

            if (item.isContract) {
                pdfUrl = `${API_BASE_URL}/api/view-pdf?username=${username}&folderId=${currentFolderId}&contractId=${item.id}`;
                labelSpan = `
                    <span style="font-weight: bold; font-size: 15px; color: ${isVoid ? '#94a3b8' : '#1e293b'}; ${isVoid ? 'text-decoration: line-through;' : ''}">
                        ${labelText}
                    </span>
                `;
            } else {
                pdfUrl = `${API_BASE_URL}/api/view-pdf?username=${username}&folderId=${currentFolderId}&termination=true`;
                labelSpan = `
                    <span style="font-weight: bold; font-size: 15px; color: #ef4444;">
                        ${labelText}
                    </span>
                `;
            }

            const viewButton = `
                <button onclick="window.open('${pdfUrl}', '_blank')" style="padding: 4px 10px; font-size: 11px; font-weight: 600; border-radius: 6px; border: 1px solid var(--border-blue); background: #f8fafc; color: var(--brand-blue); cursor: pointer; transition: all 0.2s;" onmouseover="this.style.background='#e0f2fe'" onmouseout="this.style.background='#f8fafc'">
                    View
                </button>
            `;

            return `
                <div style="border-bottom: 1px solid #ddd; padding: 10px; margin-bottom: 5px; ${isVoid ? 'background: #f8fafc;' : ''}; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <div>${labelSpan}</div>
                        <div style="margin-top: 4px;"><small style="color: #888;">${item.date}</small></div>
                    </div>
                    <div>
                        ${viewButton}
                    </div>
                </div>
            `;
        }).join('');
    } else {
        container.innerHTML = '<p>No contracts found for this project.</p>';
    }
}

const canvas = document.getElementById('sig-canvas');
const ctx = canvas.getContext('2d');
let writing = false;

canvas.onmousedown = () => writing = true;
canvas.onmouseup = () => writing = false;
canvas.onmousemove = (e) => {
    if (!writing) return;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineTo(e.offsetX, e.offsetY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(e.offsetX, e.offsetY);
};

function clearCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
}

// When saving, convert the drawing to a string to store in JSON
function getSignatureImage() {
    return canvas.toDataURL(); // Converts drawing to a Base64 string
}

// --- Voice Input (Speech-to-Text) Implementation ---
function initVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        return; // Speech recognition not supported in this browser
    }

    // Find all text inputs and textareas
    const targets = document.querySelectorAll('input[type="text"], textarea');
    targets.forEach(input => {
        // Skip if already initialized
        if (input.dataset.voiceInit === "true") return;
        input.dataset.voiceInit = "true";

        // Create container wrapper
        const wrapper = document.createElement('div');
        wrapper.className = 'input-voice-wrapper';
        
        // Insert wrapper before input
        input.parentNode.insertBefore(wrapper, input);
        // Move input inside wrapper
        wrapper.appendChild(input);

        // Create mic button
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'voice-input-btn';
        btn.title = 'Voice Input';
        btn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"></path>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                <line x1="12" y1="19" x2="12" y2="22"></line>
            </svg>
        `;

        wrapper.appendChild(btn);

        // Initialize SpeechRecognition
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = navigator.language || 'en-US';

        let isListening = false;

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isListening) {
                rec.stop();
            } else {
                // Stop any other active instances first
                document.querySelectorAll('.voice-input-btn.listening').forEach(activeBtn => {
                    activeBtn.click();
                });
                rec.start();
            }
        });

        rec.onstart = () => {
            isListening = true;
            btn.classList.add('listening');
            input.placeholder = "Listening...";
        };

        rec.onresult = (event) => {
            const text = event.results[0][0].transcript;
            if (input.value) {
                input.value += ' ' + text;
            } else {
                input.value = text;
            }
            // Trigger input and change events to update bindings/listeners
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.dispatchEvent(new Event('change', { bubbles: true }));
        };

        rec.onerror = (event) => {
            console.error("Speech recognition error:", event.error);
            btn.classList.remove('listening');
            isListening = false;
        };

        rec.onend = () => {
            btn.classList.remove('listening');
            isListening = false;
            input.placeholder = input.getAttribute('placeholder') || '';
        };
    });
}

// Initialize on script load
initVoiceInput();

// Setup MutationObserver to watch for dynamically added text fields
const voiceObserver = new MutationObserver(() => {
    initVoiceInput();
});
voiceObserver.observe(document.body, { childList: true, subtree: true });

function copyCompanyId() {
    const compIdEl = document.getElementById('admin-company-id-display');
    const compId = compIdEl ? compIdEl.innerText.trim() : (sessionStorage.getItem('companyId') || '');
    if (!compId || compId === '-') {
        return alert("No Company ID available to copy.");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(compId).then(() => {
            alert(t('company_id_copied', "Company ID copied to clipboard!"));
        }).catch(() => {
            prompt("Company ID:", compId);
        });
    } else {
        prompt("Company ID:", compId);
    }
}

// --- Admin Console Functions ---
let currentAdminTab = 'projects';
let currentCompanyEmployees = [];

function switchAdminTab(tabName) {
    currentAdminTab = tabName;

    const btnProjects = document.getElementById('admin-tab-btn-projects');
    const btnCompanyInfo = document.getElementById('admin-tab-btn-company-info');
    const btnPeople = document.getElementById('admin-tab-btn-people');

    const panelProjects = document.getElementById('admin-tab-projects');
    const panelCompanyInfo = document.getElementById('admin-tab-company-info');
    const panelPeople = document.getElementById('admin-tab-people');

    const activeStyle = { background: 'var(--primary-blue)', color: '#ffffff' };
    const inactiveStyle = { background: '#f1f5f9', color: '#475569' };

    [btnProjects, btnCompanyInfo, btnPeople].forEach(btn => {
        if (btn) {
            btn.style.background = inactiveStyle.background;
            btn.style.color = inactiveStyle.color;
        }
    });

    if (panelProjects) panelProjects.classList.add('hidden');
    if (panelCompanyInfo) panelCompanyInfo.classList.add('hidden');
    if (panelPeople) panelPeople.classList.add('hidden');

    if (tabName === 'projects') {
        if (btnProjects) {
            btnProjects.style.background = activeStyle.background;
            btnProjects.style.color = activeStyle.color;
        }
        if (panelProjects) panelProjects.classList.remove('hidden');
    } else if (tabName === 'company-info') {
        if (btnCompanyInfo) {
            btnCompanyInfo.style.background = activeStyle.background;
            btnCompanyInfo.style.color = activeStyle.color;
        }
        if (panelCompanyInfo) panelCompanyInfo.classList.remove('hidden');
        loadCompanyInfo();
    } else if (tabName === 'people') {
        if (btnPeople) {
            btnPeople.style.background = activeStyle.background;
            btnPeople.style.color = activeStyle.color;
        }
        if (panelPeople) panelPeople.classList.remove('hidden');
        loadCompanyPeople();
    }

    applyTranslations(localStorage.getItem('lang') || 'en');
}

async function loadCompanyPeople() {
    const company = sessionStorage.getItem('company');
    if (!company) return;
    try {
        const res = await fetch(`/api/admin/company-data?company=${encodeURIComponent(company)}`);
        if (!res.ok) return;
        const data = await res.json();
        currentCompanyEmployees = data.employees || [];
        renderCompanyEmployees(currentCompanyEmployees);
    } catch (err) {
        console.error("Failed to load company employees:", err);
    }
}

function renderCompanyEmployees(employees) {
    const tbody = document.getElementById('admin-people-tbody');
    const countEl = document.getElementById('admin-people-count');
    if (!tbody) return;

    if (countEl) {
        countEl.innerText = `${(employees || []).length} ${t('company_employees', 'Employees')}`;
    }

    if (!employees || employees.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 20px; color: #94a3b8;">${t('no_data', 'No employees found')}</td></tr>`;
        return;
    }

    const currentLoggedInUser = (sessionStorage.getItem('username') || '').toLowerCase();

    tbody.innerHTML = employees.map(emp => {
        const isSelf = emp.username.toLowerCase() === currentLoggedInUser;
        const isPending = emp.approved === false && !emp.denied && !emp.deactivated;
        const isActive = emp.active !== false && !emp.denied && !emp.deactivated;

        let statusBadge = '';
        if (isPending) {
            statusBadge = `<span style="display: inline-block; background: #fef3c7; color: #92400e; padding: 3px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600;">● ${t('pending_approval', 'Pending Approval')}</span>`;
        } else if (isActive) {
            statusBadge = `<span style="display: inline-block; background: #dcfce7; color: #166534; padding: 3px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600;">● ${t('active', 'Active')}</span>`;
        } else {
            statusBadge = `<span style="display: inline-block; background: #fee2e2; color: #991b1b; padding: 3px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600;">● ${t('deactive', 'Deactive')}</span>`;
        }

        let actionBtnsHtml = '';
        if (isSelf) {
            actionBtnsHtml = `
                <button type="button" class="btn-primary" disabled title="${t('cannot_deactivate_self', 'You cannot deactivate your own admin account')}" style="padding: 5px 12px; font-size: 12.5px; opacity: 0.5; cursor: not-allowed; background: #94a3b8;">
                    ${t('deactivate', 'Deactivate')}
                </button>
            `;
        } else if (isPending) {
            actionBtnsHtml = `
                <button type="button" onclick="approveUser('${emp.username.replace(/'/g, "\\'")}', event)" class="btn-primary" style="padding: 5px 12px; font-size: 12.5px; background: #10b981; border: 1px solid #059669;">
                    ${t('approve', 'Approve')}
                </button>
                <button type="button" onclick="denyUser('${emp.username.replace(/'/g, "\\'")}', event)" class="btn-primary" style="padding: 5px 12px; font-size: 12.5px; background: #ef4444; border: 1px solid #dc2626;">
                    ${t('deny', 'Deny')}
                </button>
            `;
        } else if (isActive) {
            actionBtnsHtml = `
                <button type="button" onclick="toggleUserActiveStatus('${emp.username.replace(/'/g, "\\'")}', false, event)" class="btn-primary" style="padding: 5px 12px; font-size: 12.5px; background: #ef4444; border: 1px solid #dc2626;">
                    ${t('deactivate', 'Deactivate')}
                </button>
                <button type="button" onclick="adminResetUserPassword('${emp.username.replace(/'/g, "\\'")}', event)" class="btn-primary" style="padding: 5px 12px; font-size: 12.5px; background: #2563eb; border: 1px solid #1d4ed8;">
                    ${t('reset_password', 'Reset Password')}
                </button>
            `;
        } else {
            actionBtnsHtml = `
                <button type="button" onclick="toggleUserActiveStatus('${emp.username.replace(/'/g, "\\'")}', true, event)" class="btn-primary" style="padding: 5px 12px; font-size: 12.5px; background: #10b981; border: 1px solid #059669;">
                    ${t('activate', 'Activate')}
                </button>
                <button type="button" onclick="adminResetUserPassword('${emp.username.replace(/'/g, "\\'")}', event)" class="btn-primary" style="padding: 5px 12px; font-size: 12.5px; background: #2563eb; border: 1px solid #1d4ed8;">
                    ${t('reset_password', 'Reset Password')}
                </button>
            `;
        }

        const empRole = (emp.role || 'crew').toLowerCase();
        const roleText = t(empRole, emp.role || 'crew');
        const escapedUsername = emp.username.replace(/'/g, "\\'");
        let roleCellHtml = '';
        if (isSelf || empRole === 'super admin') {
            roleCellHtml = `<span title="${isSelf ? t('cannot_change_own_role', 'You cannot change your own role') : ''}" style="background: #f1f5f9; padding: 4px 10px; border-radius: 4px; font-size: 12.5px; font-weight: 500; display: inline-block;">${escapeHtml(roleText)}</span>`;
        } else {
            roleCellHtml = `
                <select class="admin-role-select" data-username="${escapeHtml(emp.username)}" data-prev-role="${escapeHtml(empRole)}" onchange="changeEmployeeRole('${escapedUsername}', this)" style="padding: 4px 8px; font-size: 12.5px; font-weight: 500; border-radius: 6px; border: 1px solid #cbd5e1; background: #ffffff; color: #334155; cursor: pointer;">
                    <option value="admin" ${empRole === 'admin' ? 'selected' : ''}>${escapeHtml(t('admin', 'Admin'))}</option>
                    <option value="manager" ${empRole === 'manager' ? 'selected' : ''}>${escapeHtml(t('manager', 'Manager'))}</option>
                    <option value="crew" ${empRole === 'crew' ? 'selected' : ''}>${escapeHtml(t('crew', 'Crew'))}</option>
                </select>
            `;
        }

        return `
            <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.15s ease;">
                <td style="padding: 12px; font-weight: 600; color: #1e293b;">${escapeHtml(emp.fullname || emp.username)}</td>
                <td style="padding: 12px; font-family: monospace; color: #475569;">${escapeHtml(emp.username)}</td>
                <td style="padding: 12px; color: #334155;">${roleCellHtml}</td>
                <td style="padding: 12px; color: #475569;">${emp.email ? `<a href="mailto:${encodeURI(emp.email)}" style="color: var(--brand-blue); text-decoration: none;">${escapeHtml(emp.email)}</a>` : '<span style="color: #cbd5e1;">-</span>'}</td>
                <td style="padding: 12px; color: #475569;">${emp.cellphone ? `<a href="tel:${encodeURI(emp.cellphone)}" style="color: var(--brand-blue); text-decoration: none;">${escapeHtml(emp.cellphone)}</a>` : '<span style="color: #cbd5e1;">-</span>'}</td>
                <td style="padding: 12px;">${statusBadge}</td>
                <td style="padding: 12px; text-align: right;">
                    <div style="display: inline-flex; gap: 8px; justify-content: flex-end; align-items: center;">
                        ${actionBtnsHtml}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function changeEmployeeRole(username, selectEl) {
    if (!selectEl) return;
    const newRole = selectEl.value;
    const prevRole = selectEl.getAttribute('data-prev-role') || '';
    if (newRole === prevRole) return;

    const newRoleLabel = t(newRole, newRole);
    const confirmMsg = `${t('confirm_change_role', "Are you sure you want to change this user's role?")} (${username} → ${newRoleLabel})`;
    if (!confirm(confirmMsg)) {
        selectEl.value = prevRole;
        return;
    }

    selectEl.disabled = true;
    try {
        const res = await fetch('/api/admin/update-user-role', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username,
                role: newRole,
                adminUsername: sessionStorage.getItem('username') || ''
            })
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
            selectEl.value = prevRole;
            alert(data.message || "Failed to update user role");
            return;
        }

        selectEl.setAttribute('data-prev-role', newRole);
        await loadCompanyPeople();
        if (typeof loadAdminConsole === 'function') {
            await loadAdminConsole();
        }
    } catch (err) {
        console.error("changeEmployeeRole error:", err);
        selectEl.value = prevRole;
        alert("Network error updating user role");
    } finally {
        selectEl.disabled = false;
    }
}

async function toggleUserActiveStatus(username, activate, event) {
    const confirmMsg = activate
        ? t('confirm_activate_user', 'Are you sure you want to activate this user?')
        : t('confirm_deactivate_user', 'Are you sure you want to deactivate this user? They will not be able to log in.');

    if (!confirm(confirmMsg)) {
        return;
    }

    const triggerBtn = event ? (event.target ? event.target.closest('button') : null) : null;

    await withButtonLock(triggerBtn, async () => {
        try {
            const res = await fetch('/api/admin/toggle-user-status', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, active: activate })
            });

            const data = await res.json();
            if (!res.ok || !data.success) {
                alert(data.message || "Failed to update user status");
                return;
            }

            await loadCompanyPeople();
            if (typeof loadAdminConsole === 'function') {
                await loadAdminConsole();
            }
        } catch (err) {
            console.error("toggleUserActiveStatus error:", err);
            alert("Network error updating user status");
        }
    });
}

async function adminResetUserPassword(username, event) {
    const confirmMsg = t('confirm_reset_user_password', 'Are you sure you want to send a password reset email to this user?');
    if (!confirm(confirmMsg)) {
        return;
    }

    const triggerBtn = event ? (event.target ? event.target.closest('button') : null) : null;

    await withButtonLock(triggerBtn, async () => {
        try {
            const res = await fetch('/api/admin/reset-user-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username })
            });

            const data = await res.json();
            if (!res.ok || !data.success) {
                alert(data.message || "Failed to send password reset email");
                return;
            }

            const alertHeading = t('reset_email_sent_success', 'Password reset email sent successfully!');
            if (data.simulated && data.resetLink) {
                alert(`${alertHeading}\n\n${data.message || ''}\n\nUser: ${data.username}\nEmail: ${data.email}\nReset Link: ${data.resetLink}`);
            } else {
                alert(`${alertHeading}\n\nUser: ${data.username}\nEmail: ${data.email}`);
            }
        } catch (err) {
            console.error("adminResetUserPassword error:", err);
            alert("Network error sending password reset email");
        }
    });
}

async function loadAdminConsole() {
    const company = sessionStorage.getItem('company');
    document.getElementById('admin-company-title').innerText = `Workspace Company: ${company}`;

    const res = await fetch(`/api/admin/company-data?company=${encodeURIComponent(company)}`);
    if (!res.ok) {
        alert("Failed to load admin data");
        return;
    }
    const { managers, crews, projects, pendingUsers, companyId, employees } = await res.json();
    currentCompanyEmployees = employees || [];
    renderCompanyEmployees(currentCompanyEmployees);

    const resolvedCompanyId = companyId || sessionStorage.getItem('companyId') || '-';
    if (companyId) {
        sessionStorage.setItem('companyId', companyId);
    }
    const compIdDisplayEl = document.getElementById('admin-company-id-display');
    if (compIdDisplayEl) {
        compIdDisplayEl.innerText = resolvedCompanyId;
    }

    // Render Pending User Approvals
    const pendingContainer = document.getElementById('admin-pending-container');
    const pendingList = document.getElementById('admin-pending-list');
    
    if (pendingContainer && pendingList) {
        if (pendingUsers && pendingUsers.length > 0) {
            pendingContainer.style.display = 'block';
            pendingList.innerHTML = pendingUsers.map(u => `
                <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f1f5f9; padding-bottom: 12px;">
                    <div>
                        <strong style="font-size: 15px; color: #1e293b;">${u.fullname} (${u.username})</strong>
                        <div style="font-size: 12.5px; color: #64748b; margin-top: 2px;">Role requested: <strong>${u.role}</strong></div>
                    </div>
                    <div style="display: flex; gap: 8px;">
                        <button onclick="approveUser('${u.username}', event)" class="btn-primary" style="background: #10b981; padding: 6px 12px; font-size: 13px; border-radius: 6px;">Approve</button>
                        <button onclick="denyUser('${u.username}', event)" class="btn-primary" style="background: #ef4444; padding: 6px 12px; font-size: 13px; border-radius: 6px;">Deny</button>
                    </div>
                </div>
            `).join('');
        } else {
            pendingContainer.style.display = 'none';
            pendingList.innerHTML = '';
        }
    }

    const container = document.getElementById('admin-projects-list');
    if (!projects || projects.length === 0) {
        container.innerHTML = '<p>No projects found in this company.</p>';
        return;
    }

    container.innerHTML = projects.map(proj => {
        // Generate options for managers
        const managerOptionsHtml = managers.map(m => {
            const selected = m.username.toLowerCase() === proj.managerUsername.toLowerCase() ? 'selected' : '';
            return `<option value="${m.username}" ${selected}>${m.fullname} (${m.username})</option>`;
        }).join('');

        // Generate checkboxes for crews
        const crewCheckboxesHtml = crews.map(c => {
            const isAssigned = proj.crewUsernames && proj.crewUsernames.some(u => u.toLowerCase() === c.username.toLowerCase());
            return `
                <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: normal; color: var(--text-dark); cursor: pointer; margin: 2px 0;">
                    <input type="checkbox" class="crew-checkbox-${proj.id}" value="${c.username}" ${isAssigned ? 'checked' : ''} style="cursor: pointer;">
                    ${c.fullname} (${c.username})
                </label>
            `;
        }).join('');

        return `
            <div class="project-admin-card" style="border: 1px solid var(--border-blue); padding: 18px; margin-bottom: 15px; border-radius: 8px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.05); display: flex; flex-direction: column; gap: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <a href="#" onclick="openFolder(${proj.id}, '${proj.name.replace(/'/g, "\\'")}'); return false;" style="font-size: 16px; font-weight: bold; color: var(--brand-blue); text-decoration: underline;">📁 ${proj.name}</a>
                    <span style="font-size: 11px; padding: 2px 6px; border-radius: 4px; background: #e2e8f0; font-weight: bold; color: #475569;">${proj.status || 'Draft'}</span>
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-start; border-top: 1px solid #f1f5f9; padding-top: 10px;">
                    <!-- Manager Assignment -->
                    <div style="display: flex; gap: 8px; align-items: center;">
                        <span style="font-size: 13px; font-weight: 600;">Manager:</span>
                        <select id="reassign-mgr-select-${proj.id}" style="padding: 4px 8px; font-size: 13px; border-radius: 6px; border: 1px solid var(--border-blue);">
                            ${managerOptionsHtml}
                        </select>
                        <button onclick="reassignProject('manager', ${proj.id})" class="btn-primary" style="padding: 4px 10px; font-size: 12px; border-radius: 6px;">
                            Assign Manager
                        </button>
                    </div>
                    <!-- Crew Assignment -->
                    <div style="display: flex; flex-direction: column; gap: 6px;">
                        <span style="font-size: 13px; font-weight: 600;">Assigned Crews:</span>
                        <div id="crew-checkboxes-container-${proj.id}" style="display: flex; flex-direction: column; gap: 4px; max-height: 100px; overflow-y: auto; border: 1px solid var(--border-blue); padding: 8px; border-radius: 6px; background: #fafafa; min-width: 200px; box-sizing: border-box;">
                            ${crewCheckboxesHtml || '<span style="font-size: 12.5px; color: #94a3b8; font-style: italic;">No crews registered</span>'}
                        </div>
                        <button onclick="updateProjectCrews(${proj.id})" class="btn-primary" style="padding: 4px 10px; font-size: 12px; border-radius: 6px; margin-top: 4px;">
                            Assign Crews
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function reassignProject(type, folderId, event) {
    return withButtonLock(event, async () => {
        const selectEl = document.getElementById(`reassign-${type === 'manager' ? 'mgr' : 'crew'}-select-${folderId}`);
        const toUser = selectEl.value;

        if (!confirm(`Are you sure you want to change the ${type} of this project?`)) {
            return;
        }

        const res = await fetch('/api/admin/reassign-project', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type, folderId, toUser })
        });

        if (res.ok) {
            alert(`${type.charAt(0).toUpperCase() + type.slice(1)} reassigned successfully!`);
            loadAdminConsole();
        } else {
            const error = await res.json();
            alert("Error: " + (error.message || "Failed to reassign"));
        }
    });
}

// --- Company Branding & Information Functions ---
function updateHeaderBranding() {
    const officialName = sessionStorage.getItem('companyOfficialName') || "FieldSync Draft";
    const logo = sessionStorage.getItem('companyLogo') || "./logo.JPG";
    const nameCard = sessionStorage.getItem('companyNameCard') || "";
    
    const titleSpan = document.querySelector('.site-title');
    if (titleSpan) titleSpan.innerText = officialName;
    
    const logoImg = document.querySelector('.logo-image');
    if (logoImg) logoImg.src = logo;

    updateAppLogoLink();

    const cardContainer = document.getElementById('company-card-container');
    const cardText = document.getElementById('company-card-text');
    if (cardContainer && cardText) {
        if (nameCard) {
            cardText.innerText = nameCard;
            cardContainer.style.display = 'block';
        } else {
            cardContainer.style.display = 'none';
        }
    }
}

// Auto-run branding update on script load
updateHeaderBranding();

async function loadCompanyInfo() {
    const company = sessionStorage.getItem('company');
    const res = await fetch(`/api/admin/company-info?company=${encodeURIComponent(company)}`);
    if (!res.ok) {
        alert("Failed to load company info");
        return;
    }
    const compInfo = await res.json();
    document.getElementById('company-official-name').value = compInfo.officialName || '';
    document.getElementById('company-name-card').value = compInfo.nameCard || '';

    const tier = compInfo.tier || 'standard';
    sessionStorage.setItem('companyTier', tier);

    const msgEl = document.getElementById('premium-status-message');
    const btnEl = document.getElementById('premium-upgrade-btn');
    if (msgEl && btnEl) {
        if (tier === 'premium') {
            msgEl.innerHTML = `<span style="color: #10b981; font-weight: bold;">✓ ${t('premium_membership', 'Premium Member Active')}</span><br/><span style="font-size: 12.5px; color: #64748b;">Supports up to 7 mins video uploads on notes for every project.</span>`;
            btnEl.style.display = 'none';
        } else {
            msgEl.innerHTML = `<span style="color: #ef4444; font-weight: bold;">Standard Plan</span><br/><span style="font-size: 12.5px; color: #64748b;">Limited to 1 minute video uploads.</span>`;
            btnEl.style.display = 'block';
        }
    }

    const preview = document.getElementById('company-logo-preview');
    const previewContainer = document.getElementById('company-logo-preview-container');
    
    const previewLogo = document.getElementById('preview-pdf-logo');
    const previewPlaceholder = document.getElementById('preview-pdf-logo-placeholder');

    if (compInfo.logo) {
        preview.src = compInfo.logo;
        preview.setAttribute('data-original-src', compInfo.logo);
        previewContainer.style.display = 'block';

        if (previewLogo && previewPlaceholder) {
            previewLogo.src = compInfo.logo;
            previewLogo.style.display = 'block';
            previewPlaceholder.style.display = 'none';
        }
    } else {
        preview.src = '';
        previewContainer.style.display = 'none';

        if (previewLogo && previewPlaceholder) {
            previewLogo.style.display = 'none';
            previewPlaceholder.style.display = 'block';
        }
    }
    // Clear file input
    document.getElementById('company-logo-input').value = '';
    
    updateLivePreview();
}

async function upgradeToPremium(event) {
    return withButtonLock(event, async () => {
        const company = sessionStorage.getItem('company');
        const msg = t('confirm_premium_upgrade', 'Confirm payment of $4.99/month to upgrade to Premium?');
        if (!confirm(msg)) {
            return;
        }
        
        const res = await fetch('/api/company/upgrade', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ company })
        });
        
        if (res.ok) {
            const data = await res.json();
            sessionStorage.setItem('companyTier', data.tier);
            alert(t('premium_upgrade_success', 'Successfully upgraded to Premium membership!'));
            loadCompanyInfo();
        } else {
            alert('Failed to upgrade to Premium');
        }
    });
}

function previewCompanyLogo() {
    const fileInput = document.getElementById('company-logo-input');
    const preview = document.getElementById('company-logo-preview');
    const previewContainer = document.getElementById('company-logo-preview-container');

    const file = fileInput.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            preview.src = e.target.result;
            previewContainer.style.display = 'block';

            // Update live preview panel logo
            const previewLogo = document.getElementById('preview-pdf-logo');
            const previewPlaceholder = document.getElementById('preview-pdf-logo-placeholder');
            if (previewLogo && previewPlaceholder) {
                previewLogo.src = e.target.result;
                previewLogo.style.display = 'block';
                previewPlaceholder.style.display = 'none';
            }
        };
        reader.readAsDataURL(file);
    }
}

async function saveCompanyInfo(event) {
    return withButtonLock(event, async () => {
        const company = sessionStorage.getItem('company');
        const officialName = document.getElementById('company-official-name').value;
        const nameCard = document.getElementById('company-name-card').value;
        const preview = document.getElementById('company-logo-preview');

        if (!officialName) {
            alert("Please enter an official company name.");
            return;
        }

        let logoData = null;
        if (preview.src && preview.src.startsWith('data:')) {
            logoData = preview.src;
        } else if (preview.src) {
            logoData = preview.getAttribute('data-original-src');
        }

        const res = await fetch('/api/admin/company-info', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                company: company,
                officialName: officialName,
                logo: logoData,
                nameCard: nameCard
            })
        });

        if (res.ok) {
            alert("Company Information saved successfully!");
            sessionStorage.setItem('companyOfficialName', officialName);
            sessionStorage.setItem('companyNameCard', nameCard);
            if (logoData) {
                sessionStorage.setItem('companyLogo', logoData);
            }
            updateHeaderBranding();
            navigate('admin');
        } else {
            alert("Failed to save company information");
        }
    });
}

// --- Note Photos Upload & Lightbox Helpers ---
let notePhotosData = [];

function previewNotePhotos() {
    const fileInput = document.getElementById('note-photos-input');
    const container = document.getElementById('note-photos-preview-container');
    if (!fileInput || !container) return;

    const files = Array.from(fileInput.files);
    
    // 1. Check max files in one note (2 max)
    if (notePhotosData.length + files.length > 2) {
        alert("You can upload a maximum of 2 attachments per note.");
        fileInput.value = '';
        return;
    }

    // 2. Check max files in the whole project (20 max)
    let totalProjectPhotos = 0;
    if (currentFolder && currentFolder.notes) {
        currentFolder.notes.forEach(note => {
            if (note.photos) {
                totalProjectPhotos += note.photos.length;
            }
        });
    }

    if (totalProjectPhotos + notePhotosData.length + files.length > 20) {
        alert(`Adding these attachments would exceed the project maximum of 20 attachments (currently has ${totalProjectPhotos}).`);
        fileInput.value = '';
        return;
    }

    // 3. Process each file
    files.forEach(file => {
        const isVideo = file.type.startsWith('video/');
        const MAX_SIZE = isVideo ? 100 * 1024 * 1024 : 5 * 1024 * 1024; // 100MB vs 5MB
        
        if (file.size > MAX_SIZE) {
            alert(`File "${file.name}" exceeds the maximum size limit of ${isVideo ? '100MB' : '5MB'}.`);
            return;
        }

        if (isVideo) {
            // Validate duration
            const video = document.createElement('video');
            video.preload = 'metadata';
            video.onloadedmetadata = function() {
                window.URL.revokeObjectURL(video.src);
                const duration = video.duration;
                const companyTier = sessionStorage.getItem('companyTier') || 'standard';
                const maxDuration = companyTier === 'premium' ? 420 : 60; // 7 mins vs 1 min
                
                if (duration > maxDuration) {
                    if (companyTier === 'premium') {
                        alert(`File "${file.name}" exceeds the 7 minutes limit for Premium members.`);
                    } else {
                        alert(`File "${file.name}" exceeds the 1 minute limit. Please upgrade to Premium in Company Information to upload up to 7 minutes.`);
                    }
                    return;
                }
                
                // Read and add
                const reader = new FileReader();
                reader.onload = function(e) {
                    addAttachmentPreview(e.target.result, true);
                };
                reader.readAsDataURL(file);
            };
            video.src = URL.createObjectURL(file);
        } else {
            // Read and add image
            const reader = new FileReader();
            reader.onload = function(e) {
                addAttachmentPreview(e.target.result, false);
            };
            reader.readAsDataURL(file);
        }
    });
    
    fileInput.value = '';
}

function addAttachmentPreview(dataUrl, isVideo) {
    const container = document.getElementById('note-photos-preview-container');
    if (!container) return;
    
    notePhotosData.push(dataUrl);
    
    const div = document.createElement('div');
    div.style.position = 'relative';
    div.style.display = 'inline-block';
    
    let previewEl;
    if (isVideo) {
        previewEl = document.createElement('video');
        previewEl.src = dataUrl;
        previewEl.style.width = '80px';
        previewEl.style.height = '80px';
        previewEl.style.objectFit = 'cover';
        previewEl.style.borderRadius = '4px';
        previewEl.style.border = '1px solid #ddd';
    } else {
        previewEl = document.createElement('img');
        previewEl.src = dataUrl;
        previewEl.style.width = '80px';
        previewEl.style.height = '80px';
        previewEl.style.objectFit = 'cover';
        previewEl.style.borderRadius = '4px';
        previewEl.style.border = '1px solid #ddd';
    }
    
    const removeBtn = document.createElement('button');
    removeBtn.innerHTML = '×';
    removeBtn.style.position = 'absolute';
    removeBtn.style.top = '-5px';
    removeBtn.style.right = '-5px';
    removeBtn.style.background = 'red';
    removeBtn.style.color = 'white';
    removeBtn.style.border = 'none';
    removeBtn.style.borderRadius = '50%';
    removeBtn.style.width = '20px';
    removeBtn.style.height = '20px';
    removeBtn.style.cursor = 'pointer';
    removeBtn.style.fontSize = '12px';
    removeBtn.style.fontWeight = 'bold';
    removeBtn.style.lineHeight = '18px';
    removeBtn.style.padding = '0';
    removeBtn.style.textAlign = 'center';
    
    removeBtn.onclick = function() {
        const idx = notePhotosData.indexOf(dataUrl);
        if (idx > -1) {
            notePhotosData.splice(idx, 1);
        }
        div.remove();
    };
    
    div.appendChild(previewEl);
    div.appendChild(removeBtn);
    container.appendChild(div);
}

function viewFullImage(src) {
    const modal = document.getElementById('image-modal');
    const modalImg = document.getElementById('image-modal-content');
    if (modal && modalImg) {
        modalImg.src = src;
        modal.classList.remove('hidden');
    }
}

function closeImageModal() {
    const modal = document.getElementById('image-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

function toggleReplyForm(noteId) {
    const form = document.getElementById(`reply-form-${noteId}`);
    if (form) {
        const isHidden = form.style.display === 'none' || form.style.display === '';
        form.style.display = isHidden ? 'flex' : 'none';
        if (isHidden) {
            const input = document.getElementById(`reply-input-${noteId}`);
            if (input) {
                setTimeout(() => input.focus(), 50);
            }
        }
    }
}

async function submitReply(noteId, event) {
    return withButtonLock(event, async () => {
        const input = document.getElementById(`reply-input-${noteId}`);
        if (!input) return;

        const content = input.value.trim();
        if (!content) {
            alert(t('reply_cannot_be_empty', "Reply cannot be empty"));
            return;
        }

        const username = sessionStorage.getItem('username');
        const res = await fetch('/api/add-reply', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: username,
                folderId: currentFolderId,
                noteId: noteId,
                replyContent: content
            })
        });

        if (res.ok) {
            const data = await res.json().catch(() => ({}));
            input.value = '';
            const form = document.getElementById(`reply-form-${noteId}`);
            if (form) form.style.display = 'none';

            if (currentFolder && currentFolder.notes && data.reply) {
                const note = currentFolder.notes.find(n => String(n.id) === String(noteId));
                if (note) {
                    if (!note.replies) note.replies = [];
                    if (!note.replies.some(r => String(r.id) === String(data.reply.id))) {
                        note.replies.push(data.reply);
                    }
                }
            }
            await loadNotes(true);
        } else {
            const err = await res.json().catch(() => ({}));
            alert(err.message || t('failed_to_submit_reply', "Failed to submit reply"));
        }
    });
}

// --- Super Admin Console Functions ---
async function loadSuperAdminConsole() {
    const res = await fetch('/api/super-admin/data');
    if (!res.ok) {
        alert("Failed to load super admin data");
        return;
    }
    const { users, companies } = await res.json();
    
    // Populate the super-new-company select dropdown
    const companySelect = document.getElementById('super-new-company');
    if (companySelect) {
        companySelect.innerHTML = `
            <option value="">Unassigned</option>
            ${companies.map(c => `
                <option value="${c}">${c}</option>
            `).join('')}
        `;
    }

    const container = document.getElementById('super-users-list');
    if (!users || users.length === 0) {
        container.innerHTML = '<p>No users registered.</p>';
        return;
    }
    
    container.innerHTML = users.map(user => {
        const companyOptions = `
            <option value="" ${!user.company ? 'selected' : ''}>Unassigned</option>
            ${companies.map(c => `
                <option value="${c}" ${(user.company || '').toLowerCase() === (c || '').toLowerCase() ? 'selected' : ''}>${c}</option>
            `).join('')}
        `;
        
        return `
            <div style="border-bottom: 1px solid #f1f5f9; padding-bottom: 12px; display: flex; justify-content: space-between; align-items: center; gap: 15px;">
                <div>
                    <strong style="font-size: 15px; color: #1e293b;">${user.fullname} (${user.username})</strong>
                    <div style="font-size: 12.5px; color: #64748b; margin-top: 2px;">Role: <strong>${user.role}</strong> | Company: <strong>${user.company || 'Unassigned'}</strong></div>
                </div>
                <div style="display: flex; gap: 8px; align-items: center;">
                    <select id="super-assign-select-${user.username}" style="padding: 6px 10px; font-size: 13px; border-radius: 6px; border: 1px solid var(--border-blue);">
                        ${companyOptions}
                    </select>
                    <button onclick="superAssignCompany('${user.username}')" class="btn-primary" style="padding: 6px 12px; font-size: 13px; border-radius: 6px;">Assign</button>
                </div>
            </div>
        `;
    }).join('');
}

async function superCreateCompany(event) {
    return withButtonLock(event, async () => {
        const nameInput = document.getElementById('super-company-name');
        const companyName = nameInput.value.trim();
        if (!companyName) {
            alert("Please enter a company name");
            return;
        }
        
        const res = await fetch('/api/super-admin/create-company', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ companyName })
        });
        
        if (res.ok) {
            alert(`Company "${companyName}" created successfully!`);
            nameInput.value = '';
            loadSuperAdminConsole();
        } else {
            const error = await res.json();
            alert("Error: " + (error.message || "Failed to create company"));
        }
    });
}

async function superAssignCompany(username, event) {
    return withButtonLock(event, async () => {
        const select = document.getElementById(`super-assign-select-${username}`);
        if (!select) return;
        
        const company = select.value;
        const res = await fetch('/api/super-admin/assign-user-company', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, company })
        });
        
        if (res.ok) {
            alert("User company reassigned successfully!");
            loadSuperAdminConsole();
        } else {
            alert("Failed to reassign user");
        }
    });
}

async function superCreateUser(event) {
    return withButtonLock(event, async () => {
        const username = document.getElementById('super-new-user').value.trim();
        const password = document.getElementById('super-new-pass').value;
        const fullname = document.getElementById('super-new-fullname').value.trim();
        const role = document.getElementById('super-new-role').value;
        const company = document.getElementById('super-new-company').value;

        if (!username || !password || !role) {
            alert("Please fill in username, password and role");
            return;
        }

        const res = await fetch('/api/super-admin/create-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, fullname, role, company })
        });

        if (res.ok) {
            alert(`User "${username}" created successfully!`);
            document.getElementById('super-new-user').value = '';
            document.getElementById('super-new-pass').value = '';
            document.getElementById('super-new-fullname').value = '';
            loadSuperAdminConsole();
        } else {
            const error = await res.json();
            alert("Error: " + (error.message || "Failed to create user"));
        }
    });
}

function updateLivePreview() {
    const officialName = document.getElementById('company-official-name').value.trim() || "Company Name";
    const nameCard = document.getElementById('company-name-card').value.trim() || "Company Name Card Description";

    const previewName = document.getElementById('preview-pdf-company-name');
    const previewCard = document.getElementById('preview-pdf-namecard');

    if (previewName) previewName.innerText = officialName;
    if (previewCard) previewCard.innerText = nameCard;
}

function toggleSigMethod() {
    const method = document.getElementById('sig-method').value;
    const drawSec = document.getElementById('sig-draw-container');
    const linkSec = document.getElementById('sig-link-container');
    if (method === 'draw') {
        if (drawSec) drawSec.style.display = 'flex';
        if (linkSec) linkSec.style.display = 'none';
    } else {
        if (drawSec) drawSec.style.display = 'none';
        if (linkSec) linkSec.style.display = 'flex';
    }
}

function switchSuperTab(tab) {
    const consoleTab = document.getElementById('super-tab-console');
    const customersTab = document.getElementById('super-tab-customers');
    const consoleContent = document.getElementById('super-content-console');
    const customersContent = document.getElementById('super-content-customers');

    if (tab === 'console') {
        if (consoleTab) {
            consoleTab.style.background = 'var(--primary-blue)';
            consoleTab.style.color = 'white';
        }
        if (customersTab) {
            customersTab.style.background = '#f1f5f9';
            customersTab.style.color = '#475569';
        }
        if (consoleContent) consoleContent.classList.remove('hidden');
        if (customersContent) customersContent.classList.add('hidden');
        loadSuperAdminConsole();
    } else {
        if (customersTab) {
            customersTab.style.background = 'var(--primary-blue)';
            customersTab.style.color = 'white';
        }
        if (consoleTab) {
            consoleTab.style.background = '#f1f5f9';
            consoleTab.style.color = '#475569';
        }
        if (customersContent) customersContent.classList.remove('hidden');
        if (consoleContent) consoleContent.classList.add('hidden');
        loadSuperCustomerRegistry();
    }
}

async function loadSuperCustomerRegistry() {
    const res = await fetch('/api/super-admin/customers');
    if (!res.ok) {
        alert("Failed to load customer information");
        return;
    }
    const customers = await res.json();
    const tbody = document.getElementById('super-customer-table-body');
    if (!tbody) return;

    if (!customers || customers.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="padding: 15px; text-align: center; color: #64748b;">No customers registered in the database.</td></tr>`;
        return;
    }

    tbody.innerHTML = customers.map(c => `
        <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 12px 10px; font-weight: 600; color: #0f172a;">${c.customer}</td>
            <td style="padding: 12px 10px; color: #475569;">${c.phone || '<span style="color:#cbd5e1; font-style:italic;">None</span>'}</td>
            <td style="padding: 12px 10px; color: #475569;">${c.email || '<span style="color:#cbd5e1; font-style:italic;">None</span>'}</td>
            <td style="padding: 12px 10px; color: #475569;">${c.projectName}</td>
            <td style="padding: 12px 10px; font-weight: 500; color: #1e3a8a;">${c.company || '<span style="color:#cbd5e1;">Unassigned</span>'}</td>
        </tr>
    `).join('');
}

async function updateProjectStatus() {
    const select = document.getElementById('project-status-select');
    if (!select) return;
    const status = select.value;

    if (status === 'Signed') {
        if (!currentFolder || !currentFolder.contracts || currentFolder.contracts.length === 0) {
            alert("No contracts found in this project. Please add a contract first.");
            select.value = currentFolder.status || 'Draft';
            return;
        }
        // Open Signature Modal
        document.getElementById('status-signature-modal').classList.remove('hidden');
        document.getElementById('status-sig-date').valueAsDate = new Date();
        initStatusSignatureCanvases();
        if (statusSigHandler) statusSigHandler.clear();
        return; // wait for user confirmation inside modal
    }

    if (status === 'Terminated') {
        // Open Termination Modal
        document.getElementById('status-termination-modal').classList.remove('hidden');
        document.getElementById('status-term-text').value = '';
        
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const currentLocalIso = `${year}-${month}-${day}T${hours}:${minutes}`;

        const dtInput = document.getElementById('status-term-datetime');
        if (dtInput) dtInput.value = currentLocalIso;
        const dateInput = document.getElementById('status-term-date');
        if (dateInput) dateInput.value = `${year}-${month}-${day}`;

        initStatusSignatureCanvases();
        if (statusTermHandler) statusTermHandler.clear();
        return; // wait for user confirmation inside modal
    }

    await sendStatusUpdate(status);
}

async function sendStatusUpdate(status, payload = {}) {
    const res = await fetch('/api/project/update-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderId: currentFolderId, status: status, ...payload })
    });

    if (res.ok) {
        alert("Project status updated successfully!");
        loadWorkData();
    } else {
        alert("Failed to update project status");
        const select = document.getElementById('project-status-select');
        if (select) select.value = currentFolder.status || 'Draft';
    }
}

let existingCompanies = [];

async function loadExistingCompanies() {
    try {
        const res = await fetch('/api/companies');
        if (res.ok) {
            existingCompanies = await res.json();
        }
    } catch (err) {
        console.error("Failed to load existing companies", err);
    }
}

function getSimilarity(s1, s2) {
    s1 = s1.toLowerCase().trim();
    s2 = s2.toLowerCase().trim();
    if (!s1 || !s2) return 0;
    
    // Levenshtein distance
    const track = Array(s2.length + 1).fill(null).map(() => Array(s1.length + 1).fill(null));
    for (let i = 0; i <= s1.length; i += 1) {
        track[0][i] = i;
    }
    for (let j = 0; j <= s2.length; j += 1) {
        track[j][0] = j;
    }
    for (let j = 1; j <= s2.length; j += 1) {
        for (let i = 1; i <= s1.length; i += 1) {
            const indicator = s1[i - 1] === s2[j - 1] ? 0 : 1;
            track[j][i] = Math.min(
                track[j][i - 1] + 1, // deletion
                track[j - 1][i] + 1, // insertion
                track[j - 1][i - 1] + indicator // substitution
            );
        }
    }
    const distance = track[s2.length][s1.length];
    const maxLength = Math.max(s1.length, s2.length);
    return (maxLength - distance) / maxLength;
}

function onCompanyInput() {
    const input = document.getElementById('signup-company');
    const suggestionsDiv = document.getElementById('company-suggestions');
    if (!input || !suggestionsDiv) return;

    const val = input.value.trim();
    if (!val) {
        suggestionsDiv.innerHTML = '';
        suggestionsDiv.style.display = 'none';
        return;
    }

    // Filter companies matching >= 70% similarity
    const matches = existingCompanies.filter(compName => {
        const similarity = getSimilarity(val, compName);
        return similarity >= 0.7;
    });

    if (matches.length === 0) {
        suggestionsDiv.innerHTML = '';
        suggestionsDiv.style.display = 'none';
        return;
    }

    suggestionsDiv.innerHTML = matches.map(compName => `
        <div class="company-suggestion-item" 
             style="padding: 8px 12px; cursor: pointer; border-bottom: 1px solid #f1f5f9; font-size: 13.5px; color: var(--text-dark); transition: background 0.2s;" 
             onclick="selectCompanySuggestion('${compName.replace(/'/g, "\\'")}')"
             onmouseover="this.style.background='#f1f5f9'"
             onmouseout="this.style.background='white'">
            ${compName}
        </div>
    `).join('');
    suggestionsDiv.style.display = 'block';
}

function selectCompanySuggestion(name) {
    const input = document.getElementById('signup-company');
    if (input) {
        input.value = name;
    }
    const suggestionsDiv = document.getElementById('company-suggestions');
    if (suggestionsDiv) {
        suggestionsDiv.innerHTML = '';
        suggestionsDiv.style.display = 'none';
    }
}

document.addEventListener('click', (e) => {
    const suggestionsDiv = document.getElementById('company-suggestions');
    const input = document.getElementById('signup-company');
    if (suggestionsDiv && input && !input.contains(e.target) && !suggestionsDiv.contains(e.target)) {
        suggestionsDiv.style.display = 'none';
    }
});

async function approveUser(username, event) {
    return withButtonLock(event, async () => {
        const res = await fetch('/api/admin/approve-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
        });
        if (res.ok) {
            alert(`User ${username} approved successfully!`);
            loadAdminConsole();
            if (typeof loadCompanyPeople === 'function') {
                loadCompanyPeople();
            }
        } else {
            alert("Failed to approve user");
        }
    });
}

async function denyUser(username, event) {
    if (!confirm(`Are you sure you want to deny registration for ${username}?`)) return;
    return withButtonLock(event, async () => {
        const res = await fetch('/api/admin/deny-user', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
        });
        if (res.ok) {
            alert(`User ${username} denied. The user has been added to the employee list with deactive status.`);
            loadAdminConsole();
            if (typeof loadCompanyPeople === 'function') {
                loadCompanyPeople();
            }
        } else {
            alert("Failed to deny user");
        }
    });
}
async function updateProjectCrews(folderId, event) {
    return withButtonLock(event, async () => {
        const checkboxes = document.querySelectorAll(`.crew-checkbox-${folderId}`);
        const selectedCrews = Array.from(checkboxes)
            .filter(cb => cb.checked)
            .map(cb => cb.value);

        const res = await fetch('/api/admin/reassign-project-crews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folderId, crews: selectedCrews })
        });

        if (res.ok) {
            alert("Project crews updated successfully!");
            loadAdminConsole();
        } else {
            alert("Failed to update project crews");
        }
    });
}

function editProject() {
    if (!currentFolder) return alert("No active project to edit");

    // Populate the form fields
    document.getElementById('edit-project-name').value = currentFolder.projectName || '';
    document.getElementById('edit-working-address').value = currentFolder.workingAddress || '';
    document.getElementById('edit-customer-name').value = currentFolder.customerName || '';
    document.getElementById('edit-customer-phone').value = currentFolder.customerPhone || '';
    document.getElementById('edit-customer-billing').value = currentFolder.customerBillingAddress || '';
    document.getElementById('edit-customer-email').value = currentFolder.customerEmail || '';
    const crewsViewEl = document.getElementById('edit-crews-view-contract-payment');
    if (crewsViewEl) crewsViewEl.checked = !!currentFolder.crewsViewContractPayment;

    navigate('edit-project');
}

async function saveEditProject(event) {
    return withButtonLock(event, async () => {
        const projectName = document.getElementById('edit-project-name').value.trim();
        const workingAddress = document.getElementById('edit-working-address').value.trim();
        const customerName = document.getElementById('edit-customer-name').value.trim();
        const customerPhone = document.getElementById('edit-customer-phone').value.trim();
        const customerBillingAddress = document.getElementById('edit-customer-billing').value.trim();
        const customerEmail = document.getElementById('edit-customer-email').value.trim();
        const crewsViewContractPayment = document.getElementById('edit-crews-view-contract-payment').checked;

        if (!projectName || !workingAddress || !customerName || !customerPhone || !customerBillingAddress) {
            return alert("Please fill in all mandatory fields (*)");
        }

        const res = await fetch('/api/edit-folder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                folderId: currentFolderId,
                projectName,
                workingAddress,
                customerName,
                customerPhone,
                customerBillingAddress,
                customerEmail,
                crewsViewContractPayment
            })
        });

        if (res.ok) {
            alert("Project information updated successfully!");
            navigate('work');
            loadWorkData();
        } else {
            const err = await res.json().catch(() => ({}));
            alert(err.message || "Failed to update project information");
        }
    });
}

function cancelEditProject() {
    navigate('work');
}

function copyWorkingAddress(mode) {
    if (mode === 'add') {
        const working = document.getElementById('working-address').value;
        document.getElementById('customer-billing').value = working;
    } else if (mode === 'edit') {
        const working = document.getElementById('edit-working-address').value;
        document.getElementById('edit-customer-billing').value = working;
    }
}

async function loadManagerConsole() {
    const username = sessionStorage.getItem('username');
    const company = sessionStorage.getItem('company');
    document.getElementById('manager-company-title').innerText = `My Projects (${company})`;

    const res = await fetch(`/api/admin/company-data?company=${encodeURIComponent(company)}`);
    if (!res.ok) {
        alert("Failed to load project console data");
        return;
    }
    const { crews, projects } = await res.json();

    // Filter projects to only show ones owned by the current manager
    const myProjects = projects.filter(proj => proj.managerUsername.toLowerCase() === username.toLowerCase());

    const container = document.getElementById('manager-projects-list');
    if (!myProjects || myProjects.length === 0) {
        container.innerHTML = '<p>No projects found under your ownership.</p>';
        return;
    }

    container.innerHTML = myProjects.map(proj => {
        // Generate checkboxes for crews
        const crewCheckboxesHtml = crews.map(c => {
            const isAssigned = proj.crewUsernames && proj.crewUsernames.some(u => u.toLowerCase() === c.username.toLowerCase());
            return `
                <label style="display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: normal; color: var(--text-dark); cursor: pointer; margin: 2px 0;">
                    <input type="checkbox" class="manager-crew-checkbox-${proj.id}" value="${c.username}" ${isAssigned ? 'checked' : ''} style="cursor: pointer;">
                    ${c.fullname} (${c.username})
                </label>
            `;
        }).join('');

        return `
            <div class="project-admin-card" style="border: 1px solid var(--border-blue); padding: 18px; margin-bottom: 15px; border-radius: 8px; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.05); display: flex; flex-direction: column; gap: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <a href="#" onclick="openFolder(${proj.id}, '${proj.name.replace(/'/g, "\\'")}'); return false;" style="font-size: 16px; font-weight: bold; color: var(--brand-blue); text-decoration: underline;">📁 ${proj.name}</a>
                    <span style="font-size: 11px; padding: 2px 6px; border-radius: 4px; background: #e2e8f0; font-weight: bold; color: #475569;">${proj.status || 'Draft'}</span>
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-start; border-top: 1px solid #f1f5f9; padding-top: 10px;">
                    <!-- Crew Assignment only -->
                    <div style="display: flex; flex-direction: column; gap: 6px;">
                        <span style="font-size: 13px; font-weight: 600;">Assigned Crews:</span>
                        <div id="manager-crew-checkboxes-container-${proj.id}" style="display: flex; flex-direction: column; gap: 4px; max-height: 100px; overflow-y: auto; border: 1px solid var(--border-blue); padding: 8px; border-radius: 6px; background: #fafafa; min-width: 200px; box-sizing: border-box;">
                            ${crewCheckboxesHtml || '<span style="font-size: 12.5px; color: #94a3b8; font-style: italic;">No crews registered</span>'}
                        </div>
                        <button onclick="updateManagerProjectCrews(${proj.id})" class="btn-primary" style="padding: 4px 10px; font-size: 12px; border-radius: 6px; margin-top: 4px;">
                            Assign Crews
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function updateManagerProjectCrews(folderId, event) {
    return withButtonLock(event, async () => {
        const checkboxes = document.querySelectorAll(`.manager-crew-checkbox-${folderId}`);
        const selectedCrews = Array.from(checkboxes)
            .filter(cb => cb.checked)
            .map(cb => cb.value);

        const username = sessionStorage.getItem('username');

        const res = await fetch('/api/manager/reassign-project-crews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folderId, crews: selectedCrews, username })
        });

        if (res.ok) {
            alert("Project crews updated successfully!");
            loadManagerConsole();
        } else {
            const err = await res.json().catch(() => ({}));
            alert(err.message || "Failed to update project crews");
        }
    });
}

function previewContractItems() {
    const container = document.getElementById('preview-items-container');
    if (!container) return;

    if (!contractItems || contractItems.length === 0) {
        container.innerHTML = '<p style="color: #94a3b8; font-style: italic;">No items found from notes. Add notes with item prices first.</p>';
        document.getElementById('preview-total-price').value = '0.00';
        navigate('contract-preview');
        return;
    }

    container.innerHTML = contractItems.map((item, index) => `
        <div style="display: flex; gap: 15px; align-items: flex-start;">
            <textarea class="preview-item-desc" data-index="${index}" rows="2" style="flex: 1; padding: 8px 12px; font-size: 13.5px; border-radius: 6px; border: 1px solid var(--border-blue); box-sizing: border-box; resize: vertical;" oninput="onPreviewItemDescInput(${index})">${item.description}</textarea>
            <input type="number" class="preview-item-price" data-index="${index}" step="0.01" value="${item.price.toFixed(2)}" style="width: 200px; flex-shrink: 0; padding: 8px 12px; font-size: 13.5px; border-radius: 6px; border: 1px solid var(--border-blue); box-sizing: border-box; text-align: right;" oninput="onPreviewItemPriceInput(${index})">
        </div>
    `).join('');

    recalculatePreviewTotal();
    navigate('contract-preview');
}

function onPreviewItemDescInput(index) {
    const textareas = document.querySelectorAll('.preview-item-desc');
    const ta = Array.from(textareas).find(t => parseInt(t.getAttribute('data-index')) === index);
    if (ta) {
        contractItems[index].description = ta.value;
    }
}

function onPreviewItemPriceInput(index) {
    const inputs = document.querySelectorAll('.preview-item-price');
    const input = Array.from(inputs).find(inp => parseInt(inp.getAttribute('data-index')) === index);
    if (input) {
        contractItems[index].price = parseFloat(input.value) || 0;
    }
    recalculatePreviewTotal();
}

function recalculatePreviewTotal() {
    let sum = 0;
    contractItems.forEach(item => {
        sum += item.price;
    });
    document.getElementById('preview-total-price').value = sum.toFixed(2);
}

function onPreviewTotalInput() {
    // Allows direct manual edit of the total field as per "All of them are editable" requirement
}

function confirmPreviewItems() {
    const finalTotal = document.getElementById('preview-total-price').value;
    document.getElementById('price').value = finalTotal;
    
    const textareas = document.querySelectorAll('.preview-item-desc');
    textareas.forEach(ta => {
        const idx = parseInt(ta.getAttribute('data-index'));
        if (contractItems[idx]) contractItems[idx].description = ta.value;
    });
    
    const inputs = document.querySelectorAll('.preview-item-price');
    inputs.forEach(inp => {
        const idx = parseInt(inp.getAttribute('data-index'));
        if (contractItems[idx]) contractItems[idx].price = parseFloat(inp.value) || 0;
    });

    const notesPayload = contractItems.map(item => ({
        id: item.noteId,
        content: item.description,
        price: item.price
    }));

    fetch(API_BASE_URL + '/api/project/update-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderId: currentFolderId, notes: notesPayload, username: sessionStorage.getItem('username') })
    }).then(res => {
        if (res.ok) {
            loadWorkData();
        }
    });

    currentAddContractStep = 2;
    navigate('add-contract');
}

function cancelPreviewItems() {
    currentAddContractStep = 2;
    navigate('add-contract');
}

// --- Step 1 (Review & Add Notes) Controller for Add Contract Wizard ---
let currentAddContractStep = 1;
let step1NotePhotosData = [];

function escapeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function previewStep1NotePhotos() {
    const fileInput = document.getElementById('step1-note-photos-input');
    const container = document.getElementById('step1-note-photos-preview');
    if (!fileInput || !container) return;

    const files = Array.from(fileInput.files);
    
    // Check max files in one note (2 max)
    if (step1NotePhotosData.length + files.length > 2) {
        alert("You can upload a maximum of 2 attachments per note.");
        fileInput.value = '';
        return;
    }

    // Check max files in project (20 max)
    let totalProjectPhotos = 0;
    if (currentFolder && currentFolder.notes) {
        currentFolder.notes.forEach(note => {
            if (note.photos) totalProjectPhotos += note.photos.length;
        });
    }

    if (totalProjectPhotos + step1NotePhotosData.length + files.length > 20) {
        alert(`Adding these attachments would exceed the project maximum of 20 attachments (currently has ${totalProjectPhotos}).`);
        fileInput.value = '';
        return;
    }

    files.forEach(file => {
        const isVideo = file.type.startsWith('video/');
        const MAX_SIZE = isVideo ? 100 * 1024 * 1024 : 5 * 1024 * 1024;
        
        if (file.size > MAX_SIZE) {
            alert(`File "${file.name}" exceeds the maximum size limit of ${isVideo ? '100MB' : '5MB'}.`);
            return;
        }

        if (isVideo) {
            const video = document.createElement('video');
            video.preload = 'metadata';
            video.onloadedmetadata = function() {
                window.URL.revokeObjectURL(video.src);
                const duration = video.duration;
                const companyTier = sessionStorage.getItem('companyTier') || 'standard';
                const maxDuration = companyTier === 'premium' ? 420 : 60;
                
                if (duration > maxDuration) {
                    if (companyTier === 'premium') {
                        alert(`File "${file.name}" exceeds the 7 minutes limit for Premium members.`);
                    } else {
                        alert(`File "${file.name}" exceeds the 1 minute limit. Please upgrade to Premium in Company Information to upload up to 7 minutes.`);
                    }
                    return;
                }
                
                const reader = new FileReader();
                reader.onload = function(e) {
                    addStep1AttachmentPreview(e.target.result, true);
                };
                reader.readAsDataURL(file);
            };
            video.src = URL.createObjectURL(file);
        } else {
            const reader = new FileReader();
            reader.onload = function(e) {
                addStep1AttachmentPreview(e.target.result, false);
            };
            reader.readAsDataURL(file);
        }
    });

    fileInput.value = '';
}

function addStep1AttachmentPreview(dataUrl, isVideo) {
    const container = document.getElementById('step1-note-photos-preview');
    if (!container) return;

    step1NotePhotosData.push(dataUrl);

    const div = document.createElement('div');
    div.style.position = 'relative';
    div.style.display = 'inline-block';

    let previewEl;
    if (isVideo) {
        previewEl = document.createElement('video');
        previewEl.src = dataUrl;
        previewEl.style.width = '70px';
        previewEl.style.height = '70px';
        previewEl.style.objectFit = 'cover';
        previewEl.style.borderRadius = '4px';
        previewEl.style.border = '1px solid #ddd';
    } else {
        previewEl = document.createElement('img');
        previewEl.src = dataUrl;
        previewEl.style.width = '70px';
        previewEl.style.height = '70px';
        previewEl.style.objectFit = 'cover';
        previewEl.style.borderRadius = '4px';
        previewEl.style.border = '1px solid #ddd';
    }

    const removeBtn = document.createElement('button');
    removeBtn.innerHTML = '×';
    removeBtn.style.position = 'absolute';
    removeBtn.style.top = '-5px';
    removeBtn.style.right = '-5px';
    removeBtn.style.background = 'red';
    removeBtn.style.color = 'white';
    removeBtn.style.border = 'none';
    removeBtn.style.borderRadius = '50%';
    removeBtn.style.width = '20px';
    removeBtn.style.height = '20px';
    removeBtn.style.cursor = 'pointer';
    removeBtn.style.fontSize = '12px';
    removeBtn.style.fontWeight = 'bold';
    removeBtn.style.lineHeight = '18px';
    removeBtn.style.padding = '0';
    removeBtn.style.textAlign = 'center';

    removeBtn.onclick = function() {
        const idx = step1NotePhotosData.indexOf(dataUrl);
        if (idx > -1) {
            step1NotePhotosData.splice(idx, 1);
        }
        div.remove();
    };

    div.appendChild(previewEl);
    div.appendChild(removeBtn);
    container.appendChild(div);
}

async function saveStep1Note(event) {
    return withButtonLock(event, async () => {
        const content = document.getElementById('step1-note-text').value.trim();
        const price = document.getElementById('step1-note-price').value.trim();
        const uncontract = document.getElementById('step1-note-uncontract').checked;
        const username = sessionStorage.getItem('username');

        if (!content && step1NotePhotosData.length === 0) {
            return alert("Note content or photos cannot be empty");
        }

        const res = await fetch('/api/add-note', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: username,
                folderId: currentFolderId,
                noteContent: content,
                price: price || null,
                uncontract: uncontract,
                photos: step1NotePhotosData
            })
        });

        if (res.ok) {
            document.getElementById('step1-note-text').value = '';
            document.getElementById('step1-note-price').value = '';
            document.getElementById('step1-note-uncontract').checked = false;
            const previewContainer = document.getElementById('step1-note-photos-preview');
            if (previewContainer) previewContainer.innerHTML = '';
            const fileInput = document.getElementById('step1-note-photos-input');
            if (fileInput) fileInput.value = '';
            step1NotePhotosData = [];

            // Refresh current folder
            const directRes = await fetch(`/api/folder?id=${currentFolderId}&username=${encodeURIComponent(username || '')}`);
            if (directRes.ok) {
                const data = await directRes.json();
                currentFolder = data.folder;
            }

            await renderContractNotesReview();
            loadWorkData();
        } else {
            const err = await res.json().catch(() => ({}));
            alert(err.message || "Failed to add note");
        }
    });
}

async function toggleNoteUncontract(noteId, event) {
    if (event) event.stopPropagation();
    try {
        const username = sessionStorage.getItem('username');
        const res = await fetch('/api/note/toggle-uncontract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folderId: currentFolderId, noteId: noteId, username: username })
        });
        if (res.ok) {
            const data = await res.json();
            if (currentFolder && currentFolder.notes) {
                const note = currentFolder.notes.find(n => String(n.id) === String(noteId));
                if (note) note.uncontract = data.uncontract;
            }
            // Always refresh folder from server for true state
            const directRes = await fetch(`/api/folder?id=${currentFolderId}&username=${encodeURIComponent(username || '')}`);
            if (directRes.ok) {
                const fData = await directRes.json();
                currentFolder = fData.folder;
            }
            await loadWorkData();
            if (currentAddContractStep === 1) {
                await renderContractNotesReview();
            }
        }
    } catch (e) {
        console.error('Error toggling note uncontract:', e);
    }
}

async function renderContractNotesReview() {
    const username = sessionStorage.getItem('username');
    if (!currentFolder && currentFolderId) {
        const directRes = await fetch(`/api/folder?id=${currentFolderId}&username=${encodeURIComponent(username || '')}`);
        if (directRes.ok) {
            const data = await directRes.json();
            currentFolder = data.folder;
        }
    }

    const container = document.getElementById('step1-notes-container');
    const countEl = document.getElementById('step1-notes-count');
    const includedCountEl = document.getElementById('step1-summary-included-count');
    const totalPriceEl = document.getElementById('step1-summary-total-price');

    if (!container) return;

    // Filter out uncontracted notes so they never appear on the contract creation/review list
    const allNotes = (currentFolder && currentFolder.notes) ? currentFolder.notes : [];
    const notes = allNotes.filter(note => !isNoteUncontracted(note));

    let latestContractId = 0;
    if (isChangeOrderFlow && currentFolder && currentFolder.contracts && currentFolder.contracts.length > 0) {
        const latestContract = currentFolder.contracts[currentFolder.contracts.length - 1];
        latestContractId = latestContract ? latestContract.id : 0;
    }

    let includedCount = 0;
    let totalPrice = 0;

    notes.forEach(note => {
        const noteTime = note.modifiedAt || note.id;
        const isEligible = isChangeOrderFlow ? (noteTime > latestContractId) : true;
        const isIncluded = isEligible && !isNoteUncontracted(note);
        if (isIncluded) {
            includedCount++;
            totalPrice += parseNumericPrice(note.price);
        }
    });

    if (includedCountEl) includedCountEl.innerText = includedCount;
    if (totalPriceEl) totalPriceEl.innerText = `$${totalPrice.toFixed(2)}`;
    if (countEl) countEl.innerText = `${notes.length} ${t('notes_summary', 'Notes')}`;

    if (notes.length === 0) {
        container.innerHTML = `<div style="text-align: center; color: #94a3b8; padding: 40px 10px; font-size: 14px;">${t('no_notes_for_project', 'No notes found for this project. You can add one using the form on the left!')}</div>`;
        return;
    }

    container.innerHTML = notes.slice().reverse().map(note => {
        const noteTime = note.modifiedAt || note.id;
        const isEligible = isChangeOrderFlow ? (noteTime > latestContractId) : true;
        const isIncluded = isEligible && !isNoteUncontracted(note);

        const priceBadge = note.price ? `
            <span style="background: #dbeafe; color: #1e40af; font-weight: 700; font-size: 13px; padding: 3px 8px; border-radius: 6px; white-space: nowrap;">
                $${parseNumericPrice(note.price).toFixed(2)}
            </span>
        ` : '';

        let statusBadge = '';
        if (isNoteUncontracted(note)) {
            statusBadge = `<span style="background: #f1f5f9; color: #64748b; font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 4px;">${t('uncontracted_badge', 'Uncontracted')}</span>`;
        } else if (isIncluded) {
            statusBadge = `<span style="background: #dcfce7; color: #15803d; font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 4px;">✓ ${t('included_in_contract', 'Included in Contract')}</span>`;
        } else if (isChangeOrderFlow && !isEligible) {
            statusBadge = `<span style="background: #f3f4f6; color: #9ca3af; font-size: 11px; font-weight: 600; padding: 2px 7px; border-radius: 4px;">Prior Contract Note</span>`;
        }

        const photosHtml = (note.photos && note.photos.length > 0) ? `
            <div style="display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap;">
                ${note.photos.map(p => {
                    if (p.startsWith('data:video/')) {
                        return `<video src="${p}" controls style="width: 70px; height: 70px; object-fit: cover; border-radius: 4px; border: 1px solid #cbd5e1;"></video>`;
                    } else {
                        return `<img src="${p}" style="width: 70px; height: 70px; object-fit: cover; border-radius: 4px; border: 1px solid #cbd5e1; cursor: pointer;" onclick="viewFullImage('${p}')">`;
                    }
                }).join('')}
            </div>
        ` : '';

        return `
            <div style="border: 1px solid ${isIncluded ? '#bfdbfe' : '#e2e8f0'}; background: ${isIncluded ? '#f8fafc' : '#ffffff'}; border-radius: 8px; padding: 14px; display: flex; flex-direction: column; gap: 8px; box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 10px;">
                    <div style="font-size: 13.5px; color: #1e293b; line-height: 1.4; word-break: break-word; flex: 1;">
                        ${escapeHtml(note.content)}
                    </div>
                    ${priceBadge}
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; padding-top: 8px; margin-top: 4px;">
                    <div style="display: flex; align-items: center; gap: 8px;">
                        ${statusBadge}
                        <button type="button" onclick="toggleNoteUncontract('${note.id}', event)" style="padding: 2px 7px; font-size: 11px; background: #fff1f2; border: 1px solid #fecdd3; color: #be123c; border-radius: 4px; cursor: pointer; font-weight: 500;">
                            ⊘ ${t('exclude_from_contract', 'Exclude from Contract')}
                        </button>
                    </div>
                    <span style="font-size: 11px; color: #94a3b8;">${note.date || ''}</span>
                </div>
                ${photosHtml}
            </div>
        `;
    }).join('');
}

function recalculateContractItemsFromNotes() {
    let totalNotePrice = 0;
    contractItems = [];
    if (currentFolder && currentFolder.notes) {
        if (isChangeOrderFlow) {
            const latestContract = (currentFolder.contracts && currentFolder.contracts.length > 0)
                ? currentFolder.contracts[currentFolder.contracts.length - 1]
                : null;
            const latestContractId = latestContract ? latestContract.id : 0;
            const changeOrderNotes = currentFolder.notes.filter(note => {
                const noteTime = note.modifiedAt || note.id;
                return noteTime > latestContractId && !isNoteUncontracted(note);
            });
            changeOrderNotes.forEach(note => {
                const itemPrice = parseNumericPrice(note.price);
                totalNotePrice += itemPrice;
                contractItems.push({
                    noteId: note.id,
                    description: note.content || '',
                    price: itemPrice
                });
            });
        } else {
            const contractNotes = currentFolder.notes.filter(note => !isNoteUncontracted(note));
            contractNotes.forEach(note => {
                const itemPrice = parseNumericPrice(note.price);
                totalNotePrice += itemPrice;
                contractItems.push({
                    noteId: note.id,
                    description: note.content || '',
                    price: itemPrice
                });
            });
        }
    }
    document.getElementById('price').value = totalNotePrice > 0 ? totalNotePrice.toFixed(2) : '';
}

function goToContractStep1() {
    currentAddContractStep = 1;
    const step1El = document.getElementById('add-contract-step-1');
    const step2El = document.getElementById('add-contract-step-2');
    if (step1El) step1El.classList.remove('hidden');
    if (step2El) step2El.classList.add('hidden');

    const pill1 = document.getElementById('contract-step-pill-1');
    const badge1 = document.getElementById('contract-step-badge-1');
    const pill2 = document.getElementById('contract-step-pill-2');
    const badge2 = document.getElementById('contract-step-badge-2');
    if (pill1 && badge1 && pill2 && badge2) {
        pill1.style.color = 'var(--primary-blue)';
        badge1.style.background = 'var(--primary-blue)';
        badge1.style.color = 'white';
        badge1.innerText = '1';

        pill2.style.color = '#94a3b8';
        badge2.style.background = '#e2e8f0';
        badge2.style.color = '#64748b';
        badge2.innerText = '2';
    }

    renderContractNotesReview();
}

function goToContractStep2(updatePrice = true) {
    currentAddContractStep = 2;
    const step1El = document.getElementById('add-contract-step-1');
    const step2El = document.getElementById('add-contract-step-2');
    if (step1El) step1El.classList.add('hidden');
    if (step2El) step2El.classList.remove('hidden');

    const pill1 = document.getElementById('contract-step-pill-1');
    const badge1 = document.getElementById('contract-step-badge-1');
    const pill2 = document.getElementById('contract-step-pill-2');
    const badge2 = document.getElementById('contract-step-badge-2');
    if (pill1 && badge1 && pill2 && badge2) {
        pill1.style.color = '#10b981';
        badge1.style.background = '#10b981';
        badge1.style.color = 'white';
        badge1.innerHTML = '&#10003;';

        pill2.style.color = 'var(--primary-blue)';
        badge2.style.background = 'var(--primary-blue)';
        badge2.style.color = 'white';
        badge2.innerText = '2';
    }

    if (updatePrice) {
        recalculateContractItemsFromNotes();
    }
}

async function lookupCustomer(mode) {
    let url = '/api/customer-lookup?';
    if (mode === 'phone') {
        const val = document.getElementById('customer-phone').value.trim();
        if (!val) return;
        url += `phone=${encodeURIComponent(val)}`;
    } else if (mode === 'email') {
        const val = document.getElementById('customer-email').value.trim();
        if (!val) return;
        url += `email=${encodeURIComponent(val)}`;
    }

    const res = await fetch(url);
    if (res.ok) {
        const data = await res.json();
        if (data.found) {
            document.getElementById('customer-name').value = data.customerName || '';
            document.getElementById('customer-phone').value = data.customerPhone || '';
            document.getElementById('customer-email').value = data.customerEmail || '';
            document.getElementById('customer-billing').value = data.customerBillingAddress || '';
        }
    }
}

// Browser Back/Forward navigation listener
window.onpopstate = function(event) {
    if (event.state && event.state.view) {
        navigate(event.state.view, false);
    } else {
        const username = sessionStorage.getItem('username');
        if (username) {
            navigate('dashboard', false);
        } else {
            navigate('login', false);
        }
    }
};

// Initial page load hash routing setup
window.addEventListener('DOMContentLoaded', () => {
    // Check for password reset token in URL parameters or hash
    const resetParams = extractPasswordResetParams();
    let tokenParam = resetParams.token;
    let userParam = resetParams.username;

    // Load translation pref
    const lang = localStorage.getItem('lang') || 'en';
    applyTranslations(lang);

    if (tokenParam) {
        currentResetToken = tokenParam;
        currentResetUsername = userParam || '';
        toggleView('reset-password-token-section');
        const welcomeEl = document.getElementById('reset-token-welcome');
        if (welcomeEl) {
            welcomeEl.innerText = userParam
                ? `${t('reset_password_for', 'Reset password for')}: ${userParam}`
                : t('set_new_password', 'Set New Password');
        }
        return;
    }

    const username = sessionStorage.getItem('username');
    let hash = window.location.hash.substring(1);
    
    // Sub-views requiring project folder context (fall back to dashboard if refreshed)
    const contextViews = ['work', 'add-note', 'add-contract', 'contract-preview', 'final-contract-preview', 'contract-signature', 'edit-project', 'add-payment'];
    if (contextViews.includes(hash)) {
        hash = 'dashboard';
    }
    
    const defaultView = (hash === 'help') ? 'help' : (username ? (hash || 'dashboard') : 'login');
    
    window.history.replaceState({ view: defaultView }, '', '#' + defaultView);
    navigate(defaultView, false);
});

let paymentReceiptsData = [];

function previewPaymentReceipts() {
    const fileInput = document.getElementById('payment-receipt-input');
    const container = document.getElementById('payment-receipt-preview-container');
    if (!fileInput || !container) return;

    const files = Array.from(fileInput.files);

    if (paymentReceiptsData.length + files.length > 5) {
        alert("You can upload a maximum of 5 receipts per payment.");
        fileInput.value = '';
        return;
    }

    files.forEach(file => {
        const MAX_SIZE = 5 * 1024 * 1024; // 5MB limit
        if (file.size > MAX_SIZE) {
            alert(`File "${file.name}" exceeds the maximum size limit of 5MB.`);
            return;
        }

        const isPDF = file.type === 'application/pdf';

        const reader = new FileReader();
        reader.onload = function(e) {
            const dataUrl = e.target.result;
            paymentReceiptsData.push(dataUrl);

            const div = document.createElement('div');
            div.style.position = 'relative';
            div.style.display = 'inline-block';

            let previewEl;
            if (isPDF) {
                previewEl = document.createElement('div');
                previewEl.style.width = '80px';
                previewEl.style.height = '80px';
                previewEl.style.display = 'flex';
                previewEl.style.alignItems = 'center';
                previewEl.style.justifyContent = 'center';
                previewEl.style.background = '#fee2e2';
                previewEl.style.border = '1px solid #fca5a5';
                previewEl.style.color = '#b91c1c';
                previewEl.style.borderRadius = '4px';
                previewEl.style.fontSize = '10px';
                previewEl.style.fontWeight = 'bold';
                previewEl.style.padding = '4px';
                previewEl.style.textAlign = 'center';
                previewEl.innerText = 'PDF';
            } else {
                previewEl = document.createElement('img');
                previewEl.src = dataUrl;
                previewEl.style.width = '80px';
                previewEl.style.height = '80px';
                previewEl.style.objectFit = 'cover';
                previewEl.style.borderRadius = '4px';
                previewEl.style.border = '1px solid #ddd';
            }

            const removeBtn = document.createElement('button');
            removeBtn.innerHTML = '×';
            removeBtn.style.position = 'absolute';
            removeBtn.style.top = '-5px';
            removeBtn.style.right = '-5px';
            removeBtn.style.background = 'red';
            removeBtn.style.color = 'white';
            removeBtn.style.border = 'none';
            removeBtn.style.borderRadius = '50%';
            removeBtn.style.width = '20px';
            removeBtn.style.height = '20px';
            removeBtn.style.cursor = 'pointer';
            removeBtn.style.fontSize = '12px';
            removeBtn.style.fontWeight = 'bold';
            removeBtn.style.lineHeight = '18px';
            removeBtn.style.padding = '0';
            removeBtn.style.textAlign = 'center';

            removeBtn.onclick = function() {
                const idx = paymentReceiptsData.indexOf(dataUrl);
                if (idx > -1) {
                    paymentReceiptsData.splice(idx, 1);
                }
                div.remove();
            };

            div.appendChild(previewEl);
            div.appendChild(removeBtn);
            container.appendChild(div);
        };
        reader.readAsDataURL(file);
    });

    fileInput.value = '';
}

function initSignatureCanvas(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    let writing = false;

    // Mouse events
    canvas.onmousedown = (e) => {
        writing = true;
        ctx.beginPath();
        const rect = canvas.getBoundingClientRect();
        ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    };
    canvas.onmouseup = () => {
        writing = false;
        ctx.beginPath();
    };
    canvas.onmousemove = (e) => {
        if (!writing) return;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#000000';
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
    };

    // Touch events (for mobile devices)
    canvas.addEventListener('touchstart', (e) => {
        writing = true;
        ctx.beginPath();
        const touch = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        ctx.moveTo(touch.clientX - rect.left, touch.clientY - rect.top);
        e.preventDefault();
    }, { passive: false });

    canvas.addEventListener('touchend', () => {
        writing = false;
        ctx.beginPath();
    });

    canvas.addEventListener('touchmove', (e) => {
        if (!writing) return;
        const touch = e.touches[0];
        const rect = canvas.getBoundingClientRect();
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#000000';
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
        e.preventDefault();
    }, { passive: false });

    return {
        canvas,
        ctx,
        clear: () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.beginPath();
        },
        isEmpty: () => {
            const pixelBuffer = new Uint32Array(
                ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer
            );
            return !pixelBuffer.some(color => color !== 0);
        }
    };
}

let statusSigHandler = null;
let statusTermHandler = null;

function initStatusSignatureCanvases() {
    if (!statusSigHandler) {
        statusSigHandler = initSignatureCanvas('status-sig-canvas');
    }
    if (!statusTermHandler) {
        statusTermHandler = initSignatureCanvas('status-term-canvas');
    }
}

function clearStatusSigCanvas() {
    if (statusSigHandler) statusSigHandler.clear();
}

function clearStatusTermCanvas() {
    if (statusTermHandler) statusTermHandler.clear();
}

function closeStatusSignatureModal() {
    document.getElementById('status-signature-modal').classList.add('hidden');
    const select = document.getElementById('project-status-select');
    if (select) select.value = currentFolder.status || 'Draft';
}

function closeStatusTerminationModal() {
    document.getElementById('status-termination-modal').classList.add('hidden');
    const select = document.getElementById('project-status-select');
    if (select) select.value = currentFolder.status || 'Draft';
}

async function saveStatusSignature(event) {
    return withButtonLock(event, async () => {
        if (statusSigHandler && statusSigHandler.isEmpty()) {
            alert("Please sign the signature pad before saving.");
            return;
        }
        const signature = statusSigHandler.canvas.toDataURL('image/png');
        const date = document.getElementById('status-sig-date').value;
        if (!date) {
            alert("Please select a date.");
            return;
        }

        await sendStatusUpdate('Signed', { signature, date });
        document.getElementById('status-signature-modal').classList.add('hidden');
    });
}

async function saveStatusTermination(event) {
    return withButtonLock(event, async () => {
        const text = document.getElementById('status-term-text').value.trim();
        if (!text) {
            alert("Please enter the termination details / reason.");
            return;
        }
        if (statusTermHandler && statusTermHandler.isEmpty()) {
            alert("Please sign the signature pad before terminating.");
            return;
        }
        const signature = statusTermHandler.canvas.toDataURL('image/png');
        
        const dtInput = document.getElementById('status-term-datetime');
        const rawDateTime = dtInput && dtInput.value ? dtInput.value : '';
        const dateFallback = document.getElementById('status-term-date') ? document.getElementById('status-term-date').value : '';

        if (!rawDateTime && !dateFallback) {
            alert("Please select a date and time.");
            return;
        }

        const displayDateTime = rawDateTime ? rawDateTime.replace('T', ' ') : dateFallback;

        await sendStatusUpdate('Terminated', {
            terminationDoc: {
                text: text,
                reason: text,
                signature: signature,
                date: displayDateTime.split(' ')[0] || displayDateTime,
                dateTime: displayDateTime,
                timestamp: Date.now()
            }
        });
        document.getElementById('status-termination-modal').classList.add('hidden');
    });
}

let shouldVoidExistingContracts = false;

function handleNewContractClick() {
    isChangeOrderFlow = false;
    currentAddContractStep = 1;
    if (currentFolder && currentFolder.status === 'Signed_Unpaid') {
        shouldVoidExistingContracts = false; // reset
        document.getElementById('void-warning-modal').classList.remove('hidden');
    } else {
        shouldVoidExistingContracts = false;
        navigate('add-contract');
    }
}

function confirmVoidAndCreateContract() {
    isChangeOrderFlow = false;
    currentAddContractStep = 1;
    shouldVoidExistingContracts = true;
    document.getElementById('void-warning-modal').classList.add('hidden');
    navigate('add-contract');
}

function closeVoidWarningModal() {
    shouldVoidExistingContracts = false;
    document.getElementById('void-warning-modal').classList.add('hidden');
}

let isChangeOrderFlow = false;

function handleAddChangeOrderClick() {
    if (!currentFolder || !currentFolder.contracts || currentFolder.contracts.length === 0) {
        alert("No contracts found in this project. You cannot create a change order without a base contract.");
        return;
    }

    const latestContract = currentFolder.contracts[currentFolder.contracts.length - 1];
    const latestContractId = latestContract ? latestContract.id : 0;

    const changeOrderNotes = (currentFolder.notes || []).filter(note => {
        const noteTime = note.modifiedAt || note.id;
        return noteTime > latestContractId && !isNoteUncontracted(note);
    });

    if (changeOrderNotes.length === 0) {
        alert("No new or modified notes found since the latest contract was created.");
        return;
    }

    isChangeOrderFlow = true;
    currentAddContractStep = 1;

    // Prefill contract details from the latest contract
    document.getElementById('cust-name').value = latestContract.customer || '';
    document.getElementById('my-name').value = latestContract.seller || '';
    document.getElementById('phone').value = latestContract.phone || '';
    const emailInput = document.getElementById('cust-email');
    if (emailInput) emailInput.value = latestContract.email || '';
    document.getElementById('contract-date').valueAsDate = new Date();
    document.getElementById('contract-expiration-date').value = '';

    // Populate contractItems with filtered notes
    let totalNotePrice = 0;
    contractItems = [];
    changeOrderNotes.forEach(note => {
        const itemPrice = parseNumericPrice(note.price);
        totalNotePrice += itemPrice;
        contractItems.push({
            noteId: note.id,
            description: note.content || '',
            price: itemPrice
        });
    });

    document.getElementById('price').value = totalNotePrice > 0 ? totalNotePrice.toFixed(2) : '';

    // Reset signature method and clear canvas
    const methodSelect = document.getElementById('sig-method');
    if (methodSelect) {
        methodSelect.value = 'draw';
        toggleSigMethod();
    }
    clearCanvas();

    // Navigate directly to add-contract view
    navigate('add-contract');
}

