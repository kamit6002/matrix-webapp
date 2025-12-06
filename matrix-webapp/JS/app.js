// ======= STORAGE HELPERS =======
function getUsers(){ return JSON.parse(localStorage.getItem("mmc_users") || "[]"); }
function saveUsers(list){ localStorage.setItem("mmc_users", JSON.stringify(list)); }

function getClients(){ return JSON.parse(localStorage.getItem("mmc_clients") || "[]"); }
function saveClients(list){ localStorage.setItem("mmc_clients", JSON.stringify(list)); }

function getOrders(){ return JSON.parse(localStorage.getItem("mmc_orders") || "[]"); }
function saveOrders(list){ localStorage.setItem("mmc_orders", JSON.stringify(list)); }

// ======= INITIAL ADMIN USER =======
if (!localStorage.getItem("mmc_users")) {
    saveUsers([
        { email:"amit@matrixelevates.com", password:"Kumar1234", role:"admin" }
    ]);
}

document.addEventListener("DOMContentLoaded", () => {
    const loginScreen = document.getElementById("login-screen");
    const appRoot = document.getElementById("app-root");

    const loginBtn = document.getElementById("loginBtn");
    const loginError = document.getElementById("loginError");

    const logoutBtn = document.getElementById("logoutBtn");

    const clientForm = document.getElementById("client-form");
    const clientTableBody = document.getElementById("client-table");
    const orderClientSelect = document.getElementById("orderClient");

    const orderForm = document.getElementById("order-form");
    const orderTableBody = document.getElementById("order-table");
    const orderStatusSelect = document.getElementById("orderStatus");

    const invoiceOrdersTableBody = document.getElementById("invoice-orders-table");
    const invoiceTemplate = document.getElementById("invoice-template");

    const addUserForm = document.getElementById("addUserForm");
    const addUserMsg = document.getElementById("addUserMsg");
    const changePassForm = document.getElementById("changePassForm");
    const changePassMsg = document.getElementById("changePassMsg");

    let statusChartInstance = null;

    // ======= LOGIN =======
    loginBtn.addEventListener("click", () => {
        const email = document.getElementById("loginEmail").value.trim();
        const pass = document.getElementById("loginPass").value.trim();

        const users = getUsers();
        const user = users.find(u => u.email === email && u.password === pass);

        if (!user) {
            loginError.textContent = "Invalid Email or Password!";
            return;
        }

        localStorage.setItem("mmc_logged_user", JSON.stringify(user));

        loginScreen.style.display = "none";
        appRoot.style.display = "block";

        renderAll();
    });

    // AUTO LOGIN
    const savedUserJson = localStorage.getItem("mmc_logged_user");
    if (savedUserJson) {
        loginScreen.style.display = "none";
        appRoot.style.display = "block";
    }

    // ======= LOGOUT =======
    logoutBtn.addEventListener("click", () => {
        localStorage.removeItem("mmc_logged_user");
        location.reload();
    });

    // ======= NAVIGATION =======
    document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const screen = btn.dataset.screen;
            if (!screen) return;

            document.querySelectorAll(".screen").forEach(s => s.classList.add("hidden"));
            document.getElementById(`screen-${screen}`).classList.remove("hidden");

            document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");

            if (screen === "dashboard") renderDashboard();
            if (screen === "invoices") renderInvoiceOrders();
        });
    });

    // ======= CLIENTS =======
    function renderClients() {
        const clients = getClients();
        clientTableBody.innerHTML = clients
            .map(c => `<tr><td>${c.name}</td><td>${c.city}</td><td>${c.gstin}</td></tr>`)
            .join("");

        orderClientSelect.innerHTML = '<option value="">Select Client</option>' +
            clients.map(c => `<option value="${c.name}">${c.name}</option>`).join("");
    }

    clientForm.addEventListener("submit", e => {
        e.preventDefault();

        const name = document.getElementById("clientName").value.trim();
        const city = document.getElementById("clientCity").value.trim();
        const gstin = document.getElementById("clientGSTIN").value.trim();

        if (!name) return;

        const clients = getClients();
        clients.push({ name, city, gstin });
        saveClients(clients);

        clientForm.reset();
        renderClients();
        renderDashboard();
    });

    // ======= WORK ORDERS =======
    function renderOrders() {
        const orders = getOrders();
        orderTableBody.innerHTML = orders
            .map(o => `
                <tr>
                    <td>${o.clientName}</td>
                    <td>${o.orderNo}</td>
                    <td>₹${o.amount.toFixed(2)}</td>
                    <td>${o.status}</td>
                </tr>
            `)
            .join("");
    }

    orderForm.addEventListener("submit", e => {
        e.preventDefault();

        const clientName = orderClientSelect.value;
        const orderNo = document.getElementById("orderNo").value.trim();
        const amountVal = parseFloat(document.getElementById("orderAmount").value) || 0;
        const status = orderStatusSelect.value || "Pending";

        if (!clientName || !orderNo) return;

        const orders = getOrders();
        orders.push({
            id: "WO" + Date.now(),
            clientName,
            orderNo,
            amount: amountVal,
            status
        });

        saveOrders(orders);

        orderForm.reset();
        renderOrders();
        renderDashboard();
        renderInvoiceOrders();
    });

    // ======= DASHBOARD =======
    function renderDashboard() {
        const clients = getClients();
        const orders = getOrders();

        const totalClients = clients.length;
        const totalOrders = orders.length;

        let pendingOrders = 0;
        let totalAmount = 0;
        const statusCounts = { Pending:0, Completed:0, Invoiced:0 };

        orders.forEach(o => {
            const st = o.status || "Pending";
            if (st === "Pending") pendingOrders++;
            totalAmount += Number(o.amount) || 0;
            if (!statusCounts[st]) statusCounts[st] = 0;
            statusCounts[st]++;
        });

        document.getElementById("statTotalClients").textContent = totalClients;
        document.getElementById("statTotalOrders").textContent = totalOrders;
        document.getElementById("statPendingOrders").textContent = pendingOrders;
        document.getElementById("statTotalAmount").textContent = totalAmount.toFixed(2);

        const ctx = document.getElementById("statusChart").getContext("2d");

        if (statusChartInstance) {
            statusChartInstance.destroy();
        }

        statusChartInstance = new Chart(ctx, {
            type: "doughnut",
            data: {
                labels: ["Pending", "Completed", "Invoiced"],
                datasets: [{
                    data: [
                        statusCounts["Pending"] || 0,
                        statusCounts["Completed"] || 0,
                        statusCounts["Invoiced"] || 0
                    ]
                }]
            },
            options: {
                plugins: {
                    legend: {
                        labels: { color:"#e5e7eb" }
                    }
                }
            }
        });
    }

    // ======= INVOICES =======
    function renderInvoiceOrders() {
        const orders = getOrders();

        invoiceOrdersTableBody.innerHTML = orders
            .map((o, idx) => `
                <tr>
                    <td>${o.clientName}</td>
                    <td>${o.orderNo}</td>
                    <td>₹${o.amount.toFixed(2)}</td>
                    <td>${o.status}</td>
                    <td>
                      <button class="btn-primary btn-small" onclick="generateInvoice(${idx})">
                        Generate Invoice
                      </button>
                    </td>
                </tr>
            `)
            .join("");
    }

    function generateInvoice(index) {
        const orders = getOrders();
        const clients = getClients();

        const order = orders[index];
        if (!order) return;

        const client = clients.find(c => c.name === order.clientName) || { name: order.clientName };

        const invoiceNo = "MMC-" + new Date().getTime();
        const today = new Date().toLocaleDateString("en-IN");

        invoiceTemplate.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <div>
                    <h2 style="margin:0 0 5px 0;">Matrix Management Consultants Private Limited</h2>
                    <div style="font-size:12px;">Invoice</div>
                </div>
                <div>
                    <img src="assets/logo.png" style="height:60px;">
                </div>
            </div>

            <hr style="margin:10px 0 20px 0;">

            <table style="width:100%; font-size:13px; margin-bottom:15px;">
                <tr>
                    <td><strong>Invoice No:</strong> ${invoiceNo}</td>
                    <td><strong>Date:</strong> ${today}</td>
                </tr>
                <tr>
                    <td><strong>Client:</strong> ${client.name || ""}</td>
                    <td><strong>City:</strong> ${client.city || ""}</td>
                </tr>
                <tr>
                    <td><strong>GSTIN:</strong> ${client.gstin || "-"}</td>
                    <td><strong>Work Order No:</strong> ${order.orderNo}</td>
                </tr>
            </table>

            <table style="width:100%; border-collapse:collapse; font-size:13px; margin-top:10px;">
                <thead>
                    <tr>
                        <th style="border:1px solid #000; padding:6px; text-align:left;">Description</th>
                        <th style="border:1px solid #000; padding:6px; text-align:right;">Amount (₹)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td style="border:1px solid #000; padding:6px;">
                            Professional fees as per Work Order ${order.orderNo}
                        </td>
                        <td style="border:1px solid #000; padding:6px; text-align:right;">
                            ${order.amount.toFixed(2)}
                        </td>
                    </tr>
                </tbody>
                <tfoot>
                    <tr>
                        <td style="border:1px solid #000; padding:6px; text-align:right;"><strong>Total</strong></td>
                        <td style="border:1px solid #000; padding:6px; text-align:right;"><strong>${order.amount.toFixed(2)}</strong></td>
                    </tr>
                </tfoot>
            </table>

            <div style="margin-top:40px; font-size:12px;">
                <div>For <strong>Matrix Management Consultants Private Limited</strong></div>
                <div style="margin-top:40px;">Authorised Signatory</div>
            </div>
        `;

        const opt = {
            margin: 10,
            filename: invoiceNo + ".pdf",
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2 },
            jsPDF: { unit: 'pt', format: 'a4', orientation: 'portrait' }
        };

        // temporarily show the template
        invoiceTemplate.style.display = "block";

        html2pdf().from(invoiceTemplate).set(opt).save().then(() => {
            invoiceTemplate.style.display = "none";
        });
    }

    // expose for onclick()
    window.generateInvoice = generateInvoice;

    // ======= SETTINGS =======
    addUserForm.addEventListener("submit", e => {
        e.preventDefault();

        const currentUser = JSON.parse(localStorage.getItem("mmc_logged_user") || "{}");
        if (currentUser.role !== "admin") {
            addUserMsg.textContent = "Only Admin can add users!";
            return;
        }

        const email = document.getElementById("newUserEmail").value.trim();
        const password = document.getElementById("newUserPassword").value.trim();
        const role = document.getElementById("newUserRole").value;

        if (!email || !password) {
            addUserMsg.textContent = "Email and Password are required!";
            return;
        }

        const users = getUsers();
        users.push({ email, password, role });
        saveUsers(users);

        addUserMsg.textContent = "User Added Successfully!";
        addUserForm.reset();
    });

    changePassForm.addEventListener("submit", e => {
        e.preventDefault();

        const currentUser = JSON.parse(localStorage.getItem("mmc_logged_user") || "{}");
        const users = getUsers();

        const currentPassInput = document.getElementById("currentPass").value;
        const newPassInput = document.getElementById("newPass").value;

        if (currentPassInput !== currentUser.password) {
            changePassMsg.textContent = "Incorrect current password!";
            return;
        }

        const found = users.find(u => u.email === currentUser.email);
        if (!found) {
            changePassMsg.textContent = "User not found!";
            return;
        }

        found.password = newPassInput;
        saveUsers(users);

        localStorage.setItem("mmc_logged_user", JSON.stringify(found));

        changePassMsg.textContent = "Password Updated!";
        changePassForm.reset();
    });

    // ======= INITIAL RENDER =======
    function renderAll() {
        renderClients();
        renderOrders();
        renderDashboard();
        renderInvoiceOrders();
    }

    renderAll();
});
