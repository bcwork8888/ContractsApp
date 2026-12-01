require('dotenv').config();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const DATA_FILE = process.env.NODE_ENV === 'test' ? path.join(__dirname, 'data.test.json') : path.join(__dirname, 'data.json');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

const isSupabaseConfigured = Boolean(process.env.USE_LOCAL_DB !== 'true' && process.env.NODE_ENV !== 'test' && supabaseUrl && supabaseKey);
let supabase = null;

if (isSupabaseConfigured) {
    supabase = createClient(supabaseUrl, supabaseKey);
    console.log('[DB] Connected to Supabase Cloud Database');
} else {
    console.log('[DB] Running in local file mode (' + path.basename(DATA_FILE) + ')');
}

// User Metadata Cloud Serialization Helpers
function formatUserFullname(fullname, email, cellphone, resetToken, resetExpires, active, deactivated, denied) {
    let cleanName = '';
    let em = email;
    let ph = cellphone;
    let rToken = resetToken;
    let rExpires = resetExpires;
    let act = active;
    let deact = deactivated;
    let den = denied;

    if (fullname && typeof fullname === 'object' && !Array.isArray(fullname)) {
        cleanName = (fullname.fullname || fullname.username || '').split(' ::: ')[0].trim();
        em = fullname.email;
        ph = fullname.cellphone;
        rToken = fullname.resetPasswordToken || fullname.resetToken;
        rExpires = fullname.resetPasswordExpires || fullname.resetExpires;
        act = fullname.active;
        deact = fullname.deactivated;
        den = fullname.denied;
    } else {
        cleanName = (fullname || '').split(' ::: ')[0].trim();
    }

    const metaParts = [];
    if (em && typeof em === 'string' && em.trim()) {
        metaParts.push(`email=${encodeURIComponent(em.trim())}`);
    }
    if (ph && typeof ph === 'string' && ph.trim()) {
        metaParts.push(`phone=${encodeURIComponent(ph.trim())}`);
    }
    if (rToken && typeof rToken === 'string' && rToken.trim()) {
        metaParts.push(`resetToken=${encodeURIComponent(rToken.trim())}`);
    }
    if (rExpires) {
        metaParts.push(`resetExpires=${encodeURIComponent(String(rExpires))}`);
    }
    if (act !== undefined && act !== null) {
        metaParts.push(`active=${Boolean(act)}`);
    }
    if (deact) {
        metaParts.push(`deactivated=true`);
    }
    if (den) {
        metaParts.push(`denied=true`);
    }
    if (metaParts.length > 0) {
        return `${cleanName} ::: ${metaParts.join('&')}`;
    }
    return cleanName;
}

function parseUserFullname(rawFullname) {
    if (!rawFullname || typeof rawFullname !== 'string') {
        return { fullname: '', email: '', cellphone: '', resetPasswordToken: null, resetPasswordExpires: null, active: undefined, deactivated: undefined, denied: undefined };
    }
    const parts = rawFullname.split(' ::: ');
    const cleanName = parts[0].trim();
    let email = '';
    let cellphone = '';
    let resetPasswordToken = null;
    let resetPasswordExpires = null;
    let active = undefined;
    let deactivated = undefined;
    let denied = undefined;
    if (parts.length > 1) {
        try {
            const params = new URLSearchParams(parts[1]);
            email = params.get('email') ? decodeURIComponent(params.get('email')) : '';
            cellphone = params.get('phone') ? decodeURIComponent(params.get('phone')) : '';
            resetPasswordToken = params.get('resetToken') ? decodeURIComponent(params.get('resetToken')) : null;
            const exp = params.get('resetExpires') ? decodeURIComponent(params.get('resetExpires')) : null;
            resetPasswordExpires = exp ? Number(exp) : null;
            if (params.has('active')) {
                active = params.get('active') === 'true';
            }
            if (params.has('deactivated')) {
                deactivated = params.get('deactivated') === 'true';
            }
            if (params.has('denied')) {
                denied = params.get('denied') === 'true';
            }
        } catch (e) {
            // ignore malformed metadata
        }
    }
    return { fullname: cleanName, email, cellphone, resetPasswordToken, resetPasswordExpires, active, deactivated, denied };
}

// Metadata serialization for note uncontract flag when Supabase notes table lacks an uncontract column
function formatNoteContent(content, uncontract) {
    const raw = (content || '').trim();
    const cleanContent = raw.replace(/\s*:::\s*uncontract=(true|false)/gi, '').trim();
    if (uncontract) {
        return cleanContent ? `${cleanContent} ::: uncontract=true` : '::: uncontract=true';
    }
    return cleanContent;
}

function parseNoteContent(rawContent) {
    if (!rawContent || typeof rawContent !== 'string') {
        return { content: '', uncontract: false };
    }
    if (rawContent.includes('::: uncontract=')) {
        const parts = rawContent.split('::: uncontract=');
        const cleanContent = parts[0].trim();
        const uncontractVal = parts[1].trim().toLowerCase() === 'true';
        return { content: cleanContent, uncontract: uncontractVal };
    }
    return { content: rawContent, uncontract: false };
}

// Metadata serialization for project payments, paymentStatus & crewsViewContractPayment when Supabase projects table lacks dedicated columns
function formatProjectBillingAddress(billingAddress, payments, paymentStatus, crewsViewContractPayment) {
    const raw = (billingAddress || '').trim();
    const cleanAddress = raw.split(' ::: fs_meta=')[0].trim();
    const metaObj = {};
    if (payments && Array.isArray(payments) && payments.length > 0) {
        metaObj.payments = payments.map(p => ({
            id: isNaN(p.id) ? p.id : Number(p.id),
            amount: typeof p.amount === 'number' ? p.amount : parseFloat(p.amount),
            date: p.date || '',
            method: p.method || 'Cash',
            depositPaidFull: Boolean(p.depositPaidFull),
            notes: p.notes || ''
        }));
    }
    if (paymentStatus && paymentStatus !== 'N/A') {
        metaObj.paymentStatus = paymentStatus;
    }
    if (crewsViewContractPayment !== undefined && crewsViewContractPayment !== null) {
        metaObj.crewsViewContractPayment = Boolean(crewsViewContractPayment);
    }

    if (Object.keys(metaObj).length > 0) {
        return `${cleanAddress} ::: fs_meta=${encodeURIComponent(JSON.stringify(metaObj))}`;
    }
    return cleanAddress;
}

function parseProjectBillingAddress(rawBillingAddress) {
    if (!rawBillingAddress || typeof rawBillingAddress !== 'string') {
        return { billingAddress: '', payments: [], paymentStatus: 'N/A', crewsViewContractPayment: undefined };
    }
    const parts = rawBillingAddress.split(' ::: fs_meta=');
    const cleanAddress = parts[0].trim();
    let payments = [];
    let paymentStatus = 'N/A';
    let crewsViewContractPayment = undefined;
    if (parts.length > 1) {
        try {
            const metaObj = JSON.parse(decodeURIComponent(parts[1]));
            if (metaObj.payments && Array.isArray(metaObj.payments)) {
                payments = metaObj.payments;
            }
            if (metaObj.paymentStatus) {
                paymentStatus = metaObj.paymentStatus;
            }
            if (metaObj.crewsViewContractPayment !== undefined) {
                crewsViewContractPayment = Boolean(metaObj.crewsViewContractPayment);
            }
        } catch (e) {
            // ignore malformed metadata
        }
    }
    return { billingAddress: cleanAddress, payments, paymentStatus, crewsViewContractPayment };
}

// Stable & Deterministic Company ID Generator
function generateCompanyId(companyKey, existingCompanies) {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    if (companyKey && typeof companyKey === 'string' && companyKey.trim().length > 0) {
        const cleanKey = companyKey.trim().toLowerCase();
        // If this company already has an assigned ID, preserve it
        if (existingCompanies && existingCompanies[cleanKey] && existingCompanies[cleanKey].companyId) {
            return existingCompanies[cleanKey].companyId;
        }
        let salt = 0;
        let id = '';
        const existingList = Object.entries(existingCompanies || {});
        do {
            const hashInput = 'COMPANY_ID_V1:' + cleanKey + (salt > 0 ? (':' + salt) : '');
            const hash = crypto.createHash('sha256').update(hashInput).digest();
            id = 'CID-';
            for (let i = 0; i < 6; i++) {
                id += chars.charAt(hash[i] % chars.length);
            }
            salt++;
        } while (existingList.some(([k, c]) => k !== cleanKey && c && c.companyId === id));
        return id;
    }

    let id = '';
    const existingList = Object.values(existingCompanies || {});
    do {
        id = 'CID-';
        for (let i = 0; i < 6; i++) {
            id += chars.charAt(Math.floor(Math.random() * chars.length));
        }
    } while (existingList.some(c => c && c.companyId === id));
    return id;
}

// Local File Helpers
function readLocalData() {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            return { users: [], companies: {} };
        }
        const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        if (!data.companies) data.companies = {};
        if (!data.users) data.users = [];
        return data;
    } catch (err) {
        console.error('[DB] Error reading local data.json:', err);
        return { users: [], companies: {} };
    }
}

function writeLocalData(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
        // Ignored in read-only environment
    }
}

// Asynchronous Data Accessor
async function getData() {
    if (!isSupabaseConfigured) {
        return readLocalData();
    }

    try {
        const { data: usersData, error: uErr } = await supabase.from('users').select('*');
        const { data: companiesData, error: cErr } = await supabase.from('companies').select('*');
        const { data: projectsData, error: pErr } = await supabase.from('projects').select('*');
        const { data: contractsData, error: ctErr } = await supabase.from('contracts').select('*');
        const { data: notesData, error: nErr } = await supabase.from('notes').select('*');
        const { data: repliesData, error: rErr } = await supabase.from('note_replies').select('*');

        if (uErr || cErr || pErr || ctErr || nErr || rErr) {
            console.error('[DB] Supabase query error, falling back to local storage:', uErr || cErr || pErr || ctErr || nErr || rErr);
            return readLocalData();
        }

        // Auto-seed Supabase if database tables are currently empty
        if (!usersData || usersData.length === 0) {
            console.log('[DB] Supabase database is empty. Auto-seeding initial data from data.json...');
            const localData = readLocalData();
            await saveData(localData);
            return localData;
        }

        const localData = readLocalData();

        const companies = {};
        (companiesData || []).forEach(c => {
            const localComp = localData.companies && localData.companies[c.key];
            const resolvedCompanyId = c.company_id || (localComp && localComp.companyId) || generateCompanyId(c.key, localData.companies);
            companies[c.key] = {
                companyId: resolvedCompanyId,
                officialName: c.official_name || c.key,
                logo: c.logo || './logo.JPG',
                nameCard: c.name_card || '',
                tier: c.tier || 'standard'
            };
        });

        // Merge any local companies not present in Supabase
        if (localData.companies) {
            for (const [k, v] of Object.entries(localData.companies)) {
                if (!companies[k]) {
                    companies[k] = {
                        ...v,
                        companyId: v.companyId || generateCompanyId(k, localData.companies)
                    };
                }
            }
        }

        // Keep localData in sync with resolved companies so local cache always has company IDs
        let localUpdated = false;
        if (!localData.companies) {
            localData.companies = {};
            localUpdated = true;
        }
        for (const [k, comp] of Object.entries(companies)) {
            if (!localData.companies[k] || localData.companies[k].companyId !== comp.companyId) {
                localData.companies[k] = {
                    ...(localData.companies[k] || {}),
                    companyId: comp.companyId,
                    officialName: comp.officialName || k,
                    logo: comp.logo || './logo.JPG',
                    nameCard: comp.nameCard || '',
                    tier: comp.tier || 'standard'
                };
                localUpdated = true;
            }
        }
        if (localUpdated) {
            writeLocalData(localData);
        }

        const users = (usersData || []).map(u => {
            const localUser = (localData.users || []).find(lu => lu.username && lu.username.toLowerCase() === u.username.toLowerCase());
            const userProjects = (projectsData || []).filter(p => p.username && p.username.toLowerCase() === u.username.toLowerCase());
            
            const parsedMeta = parseUserFullname(u.fullname);
            const resolvedFullname = parsedMeta.fullname || (localUser && localUser.fullname) || u.fullname;
            const resolvedEmail = u.email || (localUser && localUser.email) || parsedMeta.email || '';
            const resolvedCellphone = u.cellphone || (localUser && localUser.cellphone) || parsedMeta.cellphone || '';
            const resolvedResetToken = parsedMeta.resetPasswordToken || (localUser && localUser.resetPasswordToken) || null;
            const resolvedResetExpires = parsedMeta.resetPasswordExpires || (localUser && localUser.resetPasswordExpires) || null;

            const resolvedDenied = parsedMeta.denied !== undefined
                ? parsedMeta.denied
                : (u.denied !== undefined ? u.denied : (localUser && localUser.denied !== undefined ? localUser.denied : false));

            const resolvedDeactivated = parsedMeta.deactivated !== undefined
                ? parsedMeta.deactivated
                : (u.deactivated !== undefined ? u.deactivated : (localUser && localUser.deactivated !== undefined ? localUser.deactivated : false));

            const resolvedActive = parsedMeta.active !== undefined
                ? parsedMeta.active
                : (resolvedDenied || resolvedDeactivated ? false : (u.active !== undefined ? u.active : (localUser && localUser.active !== undefined ? localUser.active : true)));

            const resolvedApproved = resolvedDenied
                ? false
                : (resolvedDeactivated ? true : (u.approved !== undefined ? Boolean(u.approved) : (localUser && localUser.approved !== undefined ? Boolean(localUser.approved) : true)));

            const folders = userProjects.map(p => {
                let localFolder = null;
                for (const lu of (localData.users || [])) {
                    if (lu.folders && Array.isArray(lu.folders)) {
                        const found = lu.folders.find(lf => String(lf.id) === String(p.id));
                        if (found) {
                            localFolder = found;
                            break;
                        }
                    }
                }
                const projContracts = (contractsData || []).filter(c => String(c.folder_id) === String(p.id)).map(c => ({
                    id: isNaN(c.id) ? c.id : Number(c.id),
                    customer: c.customer,
                    seller: c.seller,
                    price: c.price,
                    date: c.date,
                    template: c.template,
                    phone: c.phone,
                    email: c.email,
                    signature: c.signature,
                    token: c.token,
                    signatureToken: c.token,
                    signed: Boolean(c.signed),
                    isChangeOrder: Boolean(c.is_change_order || c.isChangeOrder),
                    void: Boolean(c.void),
                    expirationDate: c.expiration_date || c.expirationDate || '',
                    companyOfficialName: c.company_official_name,
                    companyLogo: c.company_logo,
                    companyNameCard: c.company_name_card,
                    items: c.items || []
                }));

                const projNotes = (notesData || []).filter(n => String(n.folder_id) === String(p.id)).map(n => {
                    const noteReplies = (repliesData || []).filter(r => String(r.note_id) === String(n.id)).map(r => ({
                        id: isNaN(r.id) ? r.id : Number(r.id),
                        username: r.username,
                        fullname: r.fullname,
                        role: r.role,
                        content: r.content,
                        date: r.date
                    }));

                    const parsedContent = parseNoteContent(n.content);
                    const localNote = (localFolder && localFolder.notes) ? localFolder.notes.find(ln => String(ln.id) === String(n.id)) : null;
                    const isUncontract = Boolean(
                        (n.uncontract !== undefined && n.uncontract !== null)
                            ? (n.uncontract === true || n.uncontract === 'true' || n.uncontract === 1)
                            : (parsedContent.uncontract || (localNote && (localNote.uncontract === true || localNote.uncontract === 'true' || localNote.uncontract === 1)))
                    );

                    return {
                        id: isNaN(n.id) ? n.id : Number(n.id),
                        content: parsedContent.content,
                        date: n.date,
                        price: n.price,
                        uncontract: isUncontract,
                        photos: n.photos || [],
                        replies: noteReplies
                    };
                });

                const parsedBilling = parseProjectBillingAddress(p.customer_billing_address);
                const localPayments = (localFolder && Array.isArray(localFolder.payments)) ? localFolder.payments : [];
                const cloudPayments = (parsedBilling.payments && Array.isArray(parsedBilling.payments)) ? parsedBilling.payments : [];
                const mergedPaymentsMap = new Map();
                cloudPayments.forEach(pay => mergedPaymentsMap.set(String(pay.id), pay));
                localPayments.forEach(pay => {
                    if (!mergedPaymentsMap.has(String(pay.id))) {
                        mergedPaymentsMap.set(String(pay.id), pay);
                    } else {
                        const existing = mergedPaymentsMap.get(String(pay.id));
                        if ((!existing.receipts || existing.receipts.length === 0) && pay.receipts && pay.receipts.length > 0) {
                            existing.receipts = pay.receipts;
                        }
                    }
                });
                const resolvedPayments = Array.from(mergedPaymentsMap.values());
                const resolvedPaymentStatus = (parsedBilling.paymentStatus && parsedBilling.paymentStatus !== 'N/A')
                    ? parsedBilling.paymentStatus
                    : (p.payment_status || (localFolder && localFolder.paymentStatus) || 'N/A');

                return {
                    id: isNaN(p.id) ? p.id : Number(p.id),
                    name: p.name,
                    workingAddress: p.working_address,
                    customerName: p.customer_name,
                    customerPhone: p.customer_phone,
                    customerBillingAddress: parsedBilling.billingAddress,
                    customerEmail: p.customer_email,
                    status: p.status,
                    crew: p.crew,
                    crews: p.crews || [],
                    payments: resolvedPayments,
                    paymentStatus: resolvedPaymentStatus,
                    crewsViewContractPayment: parsedBilling.crewsViewContractPayment !== undefined
                        ? parsedBilling.crewsViewContractPayment
                        : (p.crews_view_contract_payment !== undefined ? Boolean(p.crews_view_contract_payment) : Boolean(localFolder && localFolder.crewsViewContractPayment)),
                    terminationDoc: p.termination_doc || (localFolder && localFolder.terminationDoc) || null,
                    contracts: projContracts,
                    notes: projNotes
                };
            });

            // Also preserve any folders in localUser.folders not present in userProjects
            if (localUser && localUser.folders && Array.isArray(localUser.folders)) {
                for (const lf of localUser.folders) {
                    if (!folders.some(f => String(f.id) === String(lf.id))) {
                        folders.push(lf);
                    }
                }
            }

            const userCompKey = (u.company || '').toLowerCase();
            const compObj = companies[userCompKey] || (localData.companies && localData.companies[userCompKey]);
            const resolvedCompanyId = u.company_id || (localUser && localUser.companyId) || (compObj && compObj.companyId) || (userCompKey ? generateCompanyId(userCompKey, companies) : '');

            return {
                username: u.username,
                password: u.password,
                fullname: resolvedFullname,
                company: u.company,
                companyId: resolvedCompanyId,
                role: u.role,
                approved: resolvedApproved,
                email: resolvedEmail,
                cellphone: resolvedCellphone,
                active: resolvedActive,
                deactivated: resolvedDeactivated,
                denied: resolvedDenied,
                resetPasswordToken: resolvedResetToken,
                resetPasswordExpires: resolvedResetExpires,
                folders: folders
            };
        });

        return { users, companies };
    } catch (err) {
        console.error('[DB] Exception querying Supabase:', err);
        return readLocalData();
    }
}

// Asynchronous Data Saver with Fast Batch Upsert
async function saveData(data) {
    writeLocalData(data);

    if (!isSupabaseConfigured) {
        return;
    }

    try {
        // 1. Batch Upsert Companies
        if (data.companies && typeof data.companies === 'object') {
            const companiesList = Object.entries(data.companies).map(([key, comp]) => ({
                key: key,
                official_name: comp.officialName || key,
                logo: comp.logo || './logo.JPG',
                name_card: comp.nameCard || '',
                tier: comp.tier || 'standard'
            }));
            if (companiesList.length > 0) {
                const { error } = await supabase.from('companies').upsert(companiesList, { onConflict: 'key' });
                if (error) console.error('[DB] Supabase batch upsert companies error:', error.message);
            }
        }

        // 2. Prepare Batches for Users, Projects, Contracts, Notes, Replies
        if (data.users && Array.isArray(data.users)) {
            const usersList = [];
            const projectsList = [];
            const contractsList = [];
            const notesList = [];
            const repliesList = [];

            for (const user of data.users) {
                const isUserActive = user.active !== false && !user.deactivated && !user.denied;
                const isUserApproved = user.approved !== false && !user.denied;
                usersList.push({
                    username: user.username.toLowerCase(),
                    password: user.password,
                    fullname: formatUserFullname(user),
                    company: user.company || '',
                    role: user.role || 'user',
                    approved: isUserApproved && isUserActive
                });

                if (user.folders && Array.isArray(user.folders)) {
                    for (const folder of user.folders) {
                        const folderIdStr = String(folder.id);
                        projectsList.push({
                            id: folderIdStr,
                            username: user.username.toLowerCase(),
                            name: folder.name,
                            working_address: folder.workingAddress || '',
                            customer_name: folder.customerName || '',
                            customer_phone: folder.customerPhone || '',
                            customer_billing_address: formatProjectBillingAddress(folder.customerBillingAddress, folder.payments, folder.paymentStatus, Boolean(folder.crewsViewContractPayment)),
                            customer_email: folder.customerEmail || '',
                            status: folder.status || 'Draft',
                            crew: folder.crew || null,
                            crews: folder.crews || []
                        });

                        if (folder.contracts && Array.isArray(folder.contracts)) {
                            for (const contract of folder.contracts) {
                                contractsList.push({
                                    id: String(contract.id),
                                    folder_id: folderIdStr,
                                    customer: contract.customer || '',
                                    seller: contract.seller || '',
                                    price: contract.price ? Number(contract.price) : 0,
                                    date: contract.date || '',
                                    template: contract.template || 'company_default',
                                    phone: contract.phone || '',
                                    email: contract.email || '',
                                    signature: contract.signature || '',
                                    token: contract.token || contract.signatureToken || null,
                                    signed: Boolean(contract.signed),
                                    company_official_name: contract.companyOfficialName || null,
                                    company_logo: contract.companyLogo || null,
                                    company_name_card: contract.companyNameCard || null,
                                    items: contract.items || []
                                });
                            }
                        }

                        if (folder.notes && Array.isArray(folder.notes)) {
                            for (const note of folder.notes) {
                                const noteIdStr = String(note.id);
                                const isUncontract = Boolean(note.uncontract === true || note.uncontract === 'true' || note.uncontract === 1 || note.uncontract === '1');
                                notesList.push({
                                    id: noteIdStr,
                                    folder_id: folderIdStr,
                                    content: formatNoteContent(note.content, isUncontract),
                                    date: note.date || '',
                                    price: note.price ? Number(note.price) : null,
                                    photos: note.photos || []
                                });

                                if (note.replies && Array.isArray(note.replies)) {
                                    for (const reply of note.replies) {
                                        repliesList.push({
                                            id: String(reply.id),
                                            note_id: noteIdStr,
                                            username: reply.username || '',
                                            fullname: reply.fullname || '',
                                            role: reply.role || '',
                                            content: reply.content || '',
                                            date: reply.date || ''
                                        });
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Sequential table-level batch upserts (satisfying foreign key dependencies)
            if (usersList.length > 0) {
                const { error } = await supabase.from('users').upsert(usersList, { onConflict: 'username' });
                if (error) console.error('[DB] Supabase batch upsert users error:', error.message);
            }

            if (projectsList.length > 0) {
                const { error } = await supabase.from('projects').upsert(projectsList, { onConflict: 'id' });
                if (error) console.error('[DB] Supabase batch upsert projects error:', error.message);
            }

            if (contractsList.length > 0) {
                const { error } = await supabase.from('contracts').upsert(contractsList, { onConflict: 'id' });
                if (error) console.error('[DB] Supabase batch upsert contracts error:', error.message);
            }

            if (notesList.length > 0) {
                const { error } = await supabase.from('notes').upsert(notesList, { onConflict: 'id' });
                if (error) console.error('[DB] Supabase batch upsert notes error:', error.message);
            }

            if (repliesList.length > 0) {
                const { error } = await supabase.from('note_replies').upsert(repliesList, { onConflict: 'id' });
                if (error) console.error('[DB] Supabase batch upsert note_replies error:', error.message);
            }
        }
    } catch (err) {
        console.error('[DB] Error saving data to Supabase:', err);
    }
}

async function testConnection() {
    if (!isSupabaseConfigured) {
        return {
            connected: false,
            mode: 'local_file',
            message: 'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables are missing on Vercel.'
        };
    }

    try {
        const { count, error } = await supabase.from('users').select('*', { count: 'exact', head: true });
        if (error) {
            return {
                connected: false,
                mode: 'supabase',
                error: error.message,
                message: 'Connected to Supabase client, but failed to query database table.'
            };
        }
        return {
            connected: true,
            mode: 'supabase',
            userCount: count,
            message: 'Successfully connected to Supabase database!'
        };
    } catch (err) {
        return {
            connected: false,
            mode: 'supabase',
            error: err.message,
            message: 'Exception connecting to Supabase.'
        };
    }
}

module.exports = {
    isSupabaseConfigured,
    supabase,
    getData,
    saveData,
    testConnection,
    readLocalData,
    writeLocalData,
    generateCompanyId,
    formatUserFullname,
    parseUserFullname,
    formatProjectBillingAddress,
    parseProjectBillingAddress
};
