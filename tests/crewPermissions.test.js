const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../server.js');

jest.setTimeout(30000);

describe('Crew Contract, Payment & Note Price Permission Enforcement', () => {
    const suffix = Date.now();
    const companyName = `CrewPerm Corp ${suffix}`;
    const mgrUser = `mgr_perm_${suffix}`;
    const crewUser = `crew_perm_${suffix}`;
    const password = 'Password123!';
    let companyId = '';
    let folderId = null;
    let contractId = null;
    let managerNoteId = null;

    beforeAll(async () => {
        // 1. Create manager (admin creates company)
        const mgrSignup = await request(app).post('/api/signup').send({
            username: mgrUser,
            password,
            fullname: 'Manager Perm',
            company: companyName,
            role: 'admin',
            email: `${mgrUser}@example.com`,
            isNewCompany: true
        });
        expect(mgrSignup.statusCode).toBe(200);
        companyId = mgrSignup.body.companyId;

        // 2. Create crew under same company & approve
        const crewSignup = await request(app).post('/api/signup').send({
            username: crewUser,
            password,
            fullname: 'Crew Perm',
            companyId,
            role: 'crew',
            email: `${crewUser}@example.com`,
            isNewCompany: false
        });
        expect(crewSignup.statusCode).toBe(200);

        const approveRes = await request(app).post('/api/admin/approve-user').send({
            username: crewUser
        });
        expect(approveRes.statusCode).toBe(200);

        // 3. Create project with crewsViewContractPayment = false
        const folderRes = await request(app).post('/api/add-folder').send({
            username: mgrUser,
            projectName: 'Restricted Project',
            workingAddress: '100 Secret St',
            customerName: 'Jane Client',
            customerPhone: '555-1111',
            customerBillingAddress: '200 Billing Ave',
            customerEmail: 'jane@example.com',
            crewsViewContractPayment: false
        });
        expect(folderRes.statusCode).toBe(200);
        folderId = folderRes.body.id;

        // 4. Assign crew to project
        const assignRes = await request(app).post('/api/admin/reassign-project-crews').send({
            folderId,
            crews: [crewUser]
        });
        expect(assignRes.statusCode).toBe(200);

        // 5. Manager adds a contracted note with a price
        const noteRes = await request(app).post('/api/add-note').send({
            username: mgrUser,
            folderId,
            noteContent: 'Install cabinets',
            price: '2500.00',
            uncontract: false
        });
        expect(noteRes.statusCode).toBe(200);

        // 6. Manager adds a contract
        const contractRes = await request(app).post('/api/add-contract').send({
            username: mgrUser,
            folderId,
            contractData: {
                customer: 'Jane Client',
                seller: 'Manager Perm',
                price: 2500,
                date: '2026-12-01',
                template: 'company_default',
                items: [{ description: 'Install cabinets', price: 2500 }]
            }
        });
        expect(contractRes.statusCode).toBe(200);
        contractId = contractRes.body.contract.id;

        // 7. Manager records a payment
        const paymentRes = await request(app).post('/api/add-payment').send({
            username: mgrUser,
            folderId,
            amount: 1000,
            date: '2026-12-01',
            method: 'Check',
            depositPaidFull: true,
            notes: 'Initial deposit'
        });
        expect(paymentRes.statusCode).toBe(200);

        // Grab managerNoteId
        const mgrFolderRes = await request(app).get(`/api/folder?id=${folderId}&username=${mgrUser}`);
        expect(mgrFolderRes.statusCode).toBe(200);
        managerNoteId = mgrFolderRes.body.folder.notes[0].id;
    });

    describe('When crewsViewContractPayment is FALSE', () => {
        test('GET /api/folders strips contracts, payments, paymentStatus, and note prices for crew', async () => {
            const res = await request(app).get(`/api/folders?username=${crewUser}`);
            expect(res.statusCode).toBe(200);
            const f = res.body.find(item => String(item.id) === String(folderId));
            expect(f).toBeDefined();
            expect(f.crewsViewContractPayment).toBe(false);
            expect(f.contracts).toEqual([]);
            expect(f.payments).toEqual([]);
            expect(f.paymentStatus).toBe('N/A');
            expect(f.notes).toHaveLength(1);
            expect(f.notes[0].content).toBe('Install cabinets');
            expect(f.notes[0].price).toBeNull();
        });

        test('GET /api/folder strips contracts, payments, paymentStatus, and note prices for crew (while manager still sees all)', async () => {
            const crewRes = await request(app).get(`/api/folder?id=${folderId}&username=${crewUser}`);
            expect(crewRes.statusCode).toBe(200);
            expect(crewRes.body.folder.contracts).toEqual([]);
            expect(crewRes.body.folder.payments).toEqual([]);
            expect(crewRes.body.folder.paymentStatus).toBe('N/A');
            expect(crewRes.body.folder.notes[0].price).toBeNull();

            const mgrRes = await request(app).get(`/api/folder?id=${folderId}&username=${mgrUser}`);
            expect(mgrRes.statusCode).toBe(200);
            expect(mgrRes.body.folder.contracts).toHaveLength(1);
            expect(mgrRes.body.folder.payments).toHaveLength(1);
            expect(mgrRes.body.folder.paymentStatus).toBe('Deposit Paid');
            expect(String(mgrRes.body.folder.notes[0].price)).toBe('2500.00');
        });

        test('GET /api/view-pdf blocks restricted crew with 403', async () => {
            const res = await request(app).get(`/api/view-pdf?username=${crewUser}&folderId=${folderId}&contractId=${contractId}`);
            expect(res.statusCode).toBe(403);
        });

        test('POST /api/add-contract and POST /api/add-payment block restricted crew with 403', async () => {
            const cRes = await request(app).post('/api/add-contract').send({
                username: crewUser,
                folderId,
                contractData: { customer: 'X', seller: 'Y', price: 100, date: '2026-12-01' }
            });
            expect(cRes.statusCode).toBe(403);

            const pRes = await request(app).post('/api/add-payment').send({
                username: crewUser,
                folderId,
                amount: 100,
                date: '2026-12-01'
            });
            expect(pRes.statusCode).toBe(403);
        });

        test('POST /api/add-note blocks restricted crew from adding a price', async () => {
            const res = await request(app).post('/api/add-note').send({
                username: crewUser,
                folderId,
                noteContent: 'Crew trying to set price',
                price: '300.00',
                uncontract: true
            });
            expect(res.statusCode).toBe(403);
            expect(res.body.message).toMatch(/price/i);
        });

        test('POST /api/add-note blocks restricted crew from adding a contracted note', async () => {
            const res = await request(app).post('/api/add-note').send({
                username: crewUser,
                folderId,
                noteContent: 'Crew trying to add contracted note',
                price: null,
                uncontract: false
            });
            expect(res.statusCode).toBe(403);
            expect(res.body.message).toMatch(/contracted/i);
        });

        test('POST /api/add-note allows restricted crew to add uncontracted note without price (and forces uncontract=true if omitted)', async () => {
            const res1 = await request(app).post('/api/add-note').send({
                username: crewUser,
                folderId,
                noteContent: 'Crew field update 1',
                price: null,
                uncontract: true
            });
            expect(res1.statusCode).toBe(200);

            const res2 = await request(app).post('/api/add-note').send({
                username: crewUser,
                folderId,
                noteContent: 'Crew field update 2'
            });
            expect(res2.statusCode).toBe(200);

            const mgrRes = await request(app).get(`/api/folder?id=${folderId}&username=${mgrUser}`);
            const note1 = mgrRes.body.folder.notes.find(n => n.content === 'Crew field update 1');
            const note2 = mgrRes.body.folder.notes.find(n => n.content === 'Crew field update 2');

            expect(note1).toBeDefined();
            expect(note1.uncontract).toBe(true);
            expect(note1.price).toBeNull();

            expect(note2).toBeDefined();
            expect(note2.uncontract).toBe(true);
            expect(note2.price).toBeNull();
        });

        test('POST /api/note/toggle-uncontract and POST /api/project/update-notes block restricted crew with 403', async () => {
            const toggleRes = await request(app).post('/api/note/toggle-uncontract').send({
                username: crewUser,
                folderId,
                noteId: managerNoteId,
                uncontract: false
            });
            expect(toggleRes.statusCode).toBe(403);

            const updateRes = await request(app).post('/api/project/update-notes').send({
                username: crewUser,
                folderId,
                notes: [{ id: managerNoteId, content: 'Hacked', price: 1, uncontract: false }]
            });
            expect(updateRes.statusCode).toBe(403);
        });
    });

    describe('When crewsViewContractPayment is toggled to TRUE', () => {
        beforeAll(async () => {
            const editRes = await request(app).post('/api/edit-folder').send({
                folderId,
                projectName: 'Restricted Project',
                workingAddress: '100 Secret St',
                customerName: 'Jane Client',
                customerPhone: '555-1111',
                customerBillingAddress: '200 Billing Ave',
                customerEmail: 'jane@example.com',
                crewsViewContractPayment: true
            });
            expect(editRes.statusCode).toBe(200);
        });

        test('Crew can view contracts, payments, and note prices and add contracted priced note', async () => {
            const folderRes = await request(app).get(`/api/folder?id=${folderId}&username=${crewUser}`);
            expect(folderRes.statusCode).toBe(200);
            expect(folderRes.body.folder.crewsViewContractPayment).toBe(true);
            expect(folderRes.body.folder.contracts).toHaveLength(1);
            expect(folderRes.body.folder.payments).toHaveLength(1);
            expect(String(folderRes.body.folder.notes[0].price)).toBe('2500.00');

            const noteRes = await request(app).post('/api/add-note').send({
                username: crewUser,
                folderId,
                noteContent: 'Crew contracted note allowed',
                price: '400.00',
                uncontract: false
            });
            expect(noteRes.statusCode).toBe(200);
        });
    });

    describe('Frontend HTML & JS safeguards', () => {
        test('index.html has container IDs for remaining balance, note price, and note uncontract', () => {
            const html = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8');
            expect(html).toContain('id="remaining-balance-container"');
            expect(html).toContain('id="note-uncontract-container"');
            expect(html).toContain('id="note-price-container"');
        });

        test('script.js gates note price rendering, remaining balance, and add-note inputs on canCurrentUserViewContractPayment', () => {
            const js = fs.readFileSync(path.join(__dirname, '../public/script.js'), 'utf8');
            expect(js).toContain('function canCurrentUserViewContractPayment(');
            expect(js).toContain('remainingBalanceContainer.style.display = canView ? \'flex\' : \'none\'');
            expect(js).toContain('priceContainer.style.display = canView ? \'block\' : \'none\'');
            expect(js).toContain('(canViewFinancials && note.price)');
        });
    });
});
