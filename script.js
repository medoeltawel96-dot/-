// تهيئة Firebase بالكونفيج بتاعك
var firebaseConfig = {
  apiKey: "AIzaSyAk9lKk6G-0RdQJW02xYsx2rq5nKxJlVS0",
  authDomain: "mogama3-coffee.firebaseapp.com",
  projectId: "mogama3-coffee",
  storageBucket: "mogama3-coffee.firebasestorage.app",
  messagingSenderId: "312735798120",
  appId: "1:312735798120:web:97ad8e28199553e156bcdd",
  measurementId: "G-G675NTMYSQ"
};

firebase.initializeApp(firebaseConfig);
if (firebase.analytics) {
  firebase.analytics();
}
var db = firebase.firestore();
var auth = firebase.auth();

// تعريف المستخدمين + ربطهم بـ Firebase Auth
// loginPassword = اللي المستخدم هيدخله
// authEmail / authPassword = اللي معمول بيهم الحساب في Firebase Auth
const USERS = {
  // الإدمن
  "Waleed": {
    loginPassword: "789456",
    authEmail: "waleed@mogama3.com",
    authPassword: "789456",
    role: "admin"
  },
  "Mariem mohamed": {
    loginPassword: "0741",
    authEmail: "mariem@mogama3.com",
    authPassword: "0741mm", // 6 حروف عشان Firebase
    role: "admin"
  },
  "Amr hamed": {
    loginPassword: "012012",
    authEmail: "amr.hamed@mogama3.com",
    authPassword: "012012",
    role: "admin"
  },
  "Admin_1": {
    loginPassword: "01067548913",
    authEmail: "admin1@mogama3.com",
    authPassword: "01067548913",
    role: "admin"
  },
  "Elian": {
    loginPassword: "654321",
    authEmail: "elian@mogama3.com",
    authPassword: "654321",
    role: "admin"
  },

  // يوزرات (وزارات - بحث فقط)
  "Amr": {
    loginPassword: "2580",
    authEmail: "amr.user@mogama3.com",
    authPassword: "2580aa",
    role: "user"
  },
  "Ali": {
    loginPassword: "3690",
    authEmail: "ali@mogama3.com",
    authPassword: "3690aa",
    role: "user"
  }
};

// حالة التطبيق
let currentUsername = null;
let currentRole = null;
let allRecords = []; // كل البيانات من Firestore
let unsubscribeRecords = null;

// عناصر الـ DOM
const loginSection   = document.getElementById("login-section");
const appSection     = document.getElementById("app-section");
const adminSection   = document.getElementById("admin-section");

const usernameInput  = document.getElementById("username");
const passwordInput  = document.getElementById("password");
const loginBtn       = document.getElementById("login-btn");
const loginError     = document.getElementById("login-error");

const welcomeText    = document.getElementById("welcome-text");
const roleText       = document.getElementById("role-text");
const logoutBtn      = document.getElementById("logout-btn");

const recordForm     = document.getElementById("record-form");
const recordIdInput  = document.getElementById("record-id");
const fullNameInput  = document.getElementById("fullName");
const nationalIdInput= document.getElementById("nationalId");
const carNumberInput = document.getElementById("carNumber");
const phoneNumberInput= document.getElementById("phoneNumber");
const workplaceInput = document.getElementById("workplace");
const saveBtn        = document.getElementById("save-btn");
const cancelEditBtn  = document.getElementById("cancel-edit-btn");
const formMessage    = document.getElementById("form-message");

const searchInput    = document.getElementById("search-input");
const exportBtn      = document.getElementById("export-btn");
const recordsTbody   = document.getElementById("records-tbody");

// تسجيل الدخول
loginBtn.addEventListener("click", handleLogin);
passwordInput.addEventListener("keyup", function (e) {
  if (e.key === "Enter") handleLogin();
});

function handleLogin() {
  const username = usernameInput.value.trim();
  const password = passwordInput.value.trim();

  loginError.textContent = "";

  if (!username || !password) {
    loginError.textContent = "من فضلك أدخل اسم المستخدم وكلمة المرور.";
    return;
  }

  const userConfig = USERS[username];
  if (!userConfig || userConfig.loginPassword !== password) {
    loginError.textContent = "بيانات الدخول غير صحيحة.";
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "جارٍ الدخول...";

  auth
    .signInWithEmailAndPassword(userConfig.authEmail, userConfig.authPassword)
    .then(function () {
      currentUsername = username;
      currentRole     = userConfig.role;

      loginSection.classList.add("hidden");
      appSection.classList.remove("hidden");

      welcomeText.textContent =
        "مرحباً، " + currentUsername;
      roleText.textContent =
        currentRole === "admin" ? "إدمن" : "مستخدم (بحث فقط)";

      updateUIForRole();
      subscribeToRecords();
    })
    .catch(function (error) {
      console.error(error);
      loginError.textContent =
        "فشل تسجيل الدخول على Firebase: " + error.message;
    })
    .finally(function () {
      loginBtn.disabled = false;
      loginBtn.textContent = "دخول";
    });
}

// تسجيل الخروج
logoutBtn.addEventListener("click", function () {
  auth.signOut().catch(function (err) {
    console.error("Auth signOut error:", err);
  });

  currentUsername = null;
  currentRole     = null;
  allRecords      = [];

  if (unsubscribeRecords) {
    unsubscribeRecords();
    unsubscribeRecords = null;
  }

  // تنظيف الشاشة
  recordsTbody.innerHTML = "";
  searchInput.value = "";
  clearForm();

  appSection.classList.add("hidden");
  loginSection.classList.remove("hidden");
});

// تحديث الواجهة حسب الدور
function updateUIForRole() {
  if (currentRole === "admin") {
    adminSection.classList.remove("hidden");
    // إظهار عمود الإجراءات
    const adminTh = document.querySelector("th.admin-only");
    if (adminTh) adminTh.style.display = "";
  } else {
    adminSection.classList.add("hidden");
    // إخفاء عمود الإجراءات
    const adminTh = document.querySelector("th.admin-only");
    if (adminTh) adminTh.style.display = "none";
  }
  renderTable();
}

// الإشتراك في بيانات Firestore (ريف تايم)
function subscribeToRecords() {
  if (unsubscribeRecords) {
    unsubscribeRecords();
    unsubscribeRecords = null;
  }

  unsubscribeRecords = db
    .collection("records")
    .orderBy("createdAt", "desc")
    .onSnapshot(
      function (snapshot) {
        allRecords = [];
        snapshot.forEach(function (doc) {
          allRecords.push({
            id: doc.id,
            ...doc.data()
          });
        });
        renderTable();
      },
      function (error) {
        console.error("Firestore error:", error);
        alert("يوجد مشكلة في الاتصال بقاعدة البيانات: " + error.message);
      }
    );
}

// عرض الجدول
function renderTable() {
  recordsTbody.innerHTML = "";

  const searchText = searchInput.value.trim().toLowerCase();

  let filtered = allRecords;

  if (searchText) {
    filtered = allRecords.filter(function (rec) {
      const name       = (rec.fullName    || "").toString().toLowerCase();
      const nid        = (rec.nationalId  || "").toString().toLowerCase();
      const car        = (rec.carNumber   || "").toString().toLowerCase();
      const phone      = (rec.phoneNumber || "").toString().toLowerCase();
      const workplace  = (rec.workplace   || "").toString().toLowerCase();

      return (
        name.includes(searchText) ||
        nid.includes(searchText)  ||
        car.includes(searchText)  ||
        phone.includes(searchText)||
        workplace.includes(searchText)
      );
    });
  }

  filtered.forEach(function (rec) {
    const tr = document.createElement("tr");

    const createdAtStr =
      rec.createdAt && rec.createdAt.toDate
        ? rec.createdAt.toDate().toLocaleString("ar-EG")
        : "";

    tr.innerHTML = `
      <td>${escapeHtml(rec.fullName || "")}</td>
      <td>${escapeHtml(rec.nationalId || "")}</td>
      <td>${escapeHtml(rec.carNumber || "")}</td>
      <td>${escapeHtml(rec.phoneNumber || "")}</td>
      <td>${escapeHtml(rec.workplace || "")}</td>
      <td>${escapeHtml(createdAtStr)}</td>
    `;

    // لو إدمن نضيف عمود الإجراءات
    if (currentRole === "admin") {
      const actionsTd = document.createElement("td");
      actionsTd.className = "admin-actions";

      const editBtn = document.createElement("button");
      editBtn.textContent = "تعديل";
      editBtn.className = "btn small secondary";
      editBtn.addEventListener("click", function () {
        startEditRecord(rec);
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.textContent = "حذف";
      deleteBtn.className = "btn small danger";
      deleteBtn.addEventListener("click", function () {
        deleteRecord(rec.id);
      });

      actionsTd.appendChild(editBtn);
      actionsTd.appendChild(deleteBtn);
      tr.appendChild(actionsTd);
    }

    recordsTbody.appendChild(tr);
  });
}

// فلترة أثناء الكتابة
searchInput.addEventListener("input", renderTable);

// إضافة / تعديل سجل
recordForm.addEventListener("submit", function (e) {
  e.preventDefault();
  if (currentRole !== "admin") return; // أمان زيادة

  const id         = recordIdInput.value;
  const fullName   = fullNameInput.value.trim();
  const nationalId = nationalIdInput.value.trim();
  const carNumber  = carNumberInput.value.trim();
  const phone      = phoneNumberInput.value.trim();
  const workplace  = workplaceInput.value.trim();

  // الحقول الإجباري بس: الاسم + الرقم القومي + مكان العمل
  if (!fullName || !nationalId || !workplace) {
    formMessage.textContent = "من فضلك أكمل الحقول الإلزامية (الاسم، الرقم القومي، مكان العمل).";
    formMessage.classList.remove("error-msg");
    formMessage.classList.add("info-msg");
    return;
  }

  const data = {
    fullName:   fullName,
    nationalId: nationalId,
    carNumber:  carNumber,   // ممكن تكون فاضية
    phoneNumber:phone,       // ممكن تكون فاضية
    workplace:  workplace,
    createdBy:  currentUsername || null,
    createdByEmail: auth.currentUser ? auth.currentUser.email : null
  };

  saveBtn.disabled = true;
  formMessage.textContent = "جارٍ الحفظ...";
  formMessage.classList.remove("error-msg");
  formMessage.classList.add("info-msg");

  if (id) {
    // تعديل سجل
    delete data.createdBy;
    delete data.createdByEmail;
    data.updatedAt = firebase.firestore.FieldValue.serverTimestamp();

    db.collection("records")
      .doc(id)
      .update(data)
      .then(function () {
        formMessage.textContent = "تم تحديث السجل بنجاح.";
        clearForm();
      })
      .catch(function (err) {
        console.error(err);
        formMessage.textContent = "خطأ أثناء التحديث: " + err.message;
        formMessage.classList.remove("info-msg");
        formMessage.classList.add("error-msg");
      })
      .finally(function () {
        saveBtn.disabled = false;
      });
  } else {
    // إضافة سجل جديد
    data.createdAt = firebase.firestore.FieldValue.serverTimestamp();

    db.collection("records")
      .add(data)
      .then(function () {
        formMessage.textContent = "تم إضافة السجل بنجاح.";
        clearForm();
      })
      .catch(function (err) {
        console.error(err);
        formMessage.textContent = "خطأ أثناء الإضافة: " + err.message;
        formMessage.classList.remove("info-msg");
        formMessage.classList.add("error-msg");
      })
      .finally(function () {
        saveBtn.disabled = false;
      });
  }
});

// بدء التعديل
function startEditRecord(rec) {
  recordIdInput.value   = rec.id;
  fullNameInput.value   = rec.fullName   || "";
  nationalIdInput.value = rec.nationalId || "";
  carNumberInput.value  = rec.carNumber  || "";
  phoneNumberInput.value= rec.phoneNumber|| "";
  workplaceInput.value  = rec.workplace  || "";

  saveBtn.textContent = "تحديث";
  cancelEditBtn.classList.remove("hidden");
  formMessage.textContent = "أنت الآن في وضع تعديل سجل.";
  formMessage.classList.remove("error-msg");
  formMessage.classList.add("info-msg");
}

// إلغاء التعديل
cancelEditBtn.addEventListener("click", function () {
  clearForm();
});

function clearForm() {
  recordIdInput.value   = "";
  fullNameInput.value   = "";
  nationalIdInput.value = "";
  carNumberInput.value  = "";
  phoneNumberInput.value= "";
  workplaceInput.value  = "";
  saveBtn.textContent   = "حفظ";
  cancelEditBtn.classList.add("hidden");
  formMessage.textContent = "";
}

// حذف سجل
function deleteRecord(id) {
  if (!confirm("هل أنت متأكد أنك تريد حذف هذا السجل؟")) return;

  db.collection("records")
    .doc(id)
    .delete()
    .catch(function (err) {
      console.error(err);
      alert("حدث خطأ أثناء الحذف: " + err.message);
    });
}

// تصدير إلى Excel (ملف CSV يدعم العربية)
exportBtn.addEventListener("click", function () {
  if (!allRecords.length) {
    alert("لا توجد بيانات للتصدير.");
    return;
  }

  const headers = [
    "الاسم",
    "الرقم القومي",
    "رقم السيارة",
    "رقم الهاتف",
    "مكان العمل",
    "تاريخ الإنشاء"
  ];

  const rows = allRecords.map(function (rec) {
    const createdAtStr =
      rec.createdAt && rec.createdAt.toDate
        ? rec.createdAt.toDate().toLocaleString("ar-EG")
        : "";

    return [
      rec.fullName   || "",
      rec.nationalId || "",
      rec.carNumber  || "",
      rec.phoneNumber|| "",
      rec.workplace  || "",
      createdAtStr
    ];
  });

  // BOM لضمان ظهور العربية صح في إكسيل
  let csvContent = "\uFEFF" + headers.join(",") + "\n";

  rows.forEach(function (row) {
    const escaped = row.map(function (field) {
      const str = (field || "").toString().replace(/"/g, '""');
      return `"${str}"`;
    });
    csvContent += escaped.join(",") + "\n";
  });

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "data.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
});

// دالة بسيطة لتأمين النص ضد الـ HTML Injection
function escapeHtml(text) {
  if (!text) return "";
  return text
    .toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}