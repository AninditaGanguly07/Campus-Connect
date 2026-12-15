document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // PAGE NAVIGATION
    // =====================================

    const pages = {
        dashboard: {
            title: "Dashboard",
            subtitle: "Welcome back! Here's your placement overview."
        },
        students: {
            title: "Students",
            subtitle: "Explore and manage registered student records."
        },
        companies: {
            title: "Companies",
            subtitle: "Explore organizations participating in recruitment."
        },
        jobs: {
            title: "Job Listings",
            subtitle: "Discover available placement opportunities."
        },
        applications: {
            title: "Applications",
            subtitle: "Monitor placement application activity."
        }
    };

    const $ = id => document.getElementById(id);

    function showPage(pageName) {

        if (!pages[pageName]) return;

        document.querySelectorAll(".page").forEach(page => {
            page.classList.add("hidden");
        });

        $(pageName).classList.remove("hidden");

        document.querySelectorAll(".nav-link").forEach(link => {
            link.classList.toggle(
                "active",
                link.dataset.page === pageName
            );
        });

        $("page-title").textContent = pages[pageName].title;
        $("page-subtitle").textContent = pages[pageName].subtitle;

        $("sidebar").classList.remove("open");

        if (pageName === "dashboard") loadStats();
        if (pageName === "students") loadStudents();
        if (pageName === "companies") loadCompanies();
        if (pageName === "jobs") loadJobs();
        if (pageName === "applications") loadApplications();
    }

    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", () => {
            showPage(link.dataset.page);
        });
    });

    document.querySelectorAll("[data-goto]").forEach(button => {
        button.addEventListener("click", () => {
            showPage(button.dataset.goto);
        });
    
    // CLICKABLE APPLICATION STATUS CARDS

document.querySelectorAll(".clickable-status").forEach(card => {

    function openStatus() {
        showPage("applications");

        document.getElementById("application-search").value = "";
        document.getElementById("application-status-filter").value =
            card.dataset.status;

        filterApplications();
    }

    card.addEventListener("click", openStatus);

    card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openStatus();
        }
    });

});
    });

    window.showPage = showPage;


    // =====================================
    // MOBILE SIDEBAR
    // =====================================

    $("menu-toggle").addEventListener("click", () => {
        $("sidebar").classList.toggle("open");
    });


    // =====================================
    // API REQUEST HANDLER
    // =====================================

    async function apiRequest(url, options = {}) {

        const response = await fetch(url, {
            ...options,
            headers: {
                ...(options.headers || {})
            }
        });

        let data;

        try {
            data = await response.json();
        } catch {
            throw new Error(
                `Server returned an invalid response (${response.status}). Check the Flask terminal.`
            );
        }

        if (!response.ok) {
            throw new Error(
                data.error || `Request failed: ${response.status}`
            );
        }

        return data;
    }


    // =====================================
    // DASHBOARD STATISTICS
    // =====================================

    async function loadStats() {

    try {

        const data = await apiRequest("/api/stats");

        // Existing dashboard statistics
        $("student-count").textContent = data.students;
        $("company-count").textContent = data.companies;
        $("job-count").textContent = data.jobs;
        $("application-count").textContent = data.applications;

        // Application status statistics
        $("applied-count").textContent = data.applied;
        $("shortlisted-count").textContent = data.shortlisted;
        $("selected-count").textContent = data.selected;
        $("rejected-count").textContent = data.rejected;

    } catch (error) {

        console.error("Dashboard API error:", error);

    }
}


    // =====================================
    // STUDENT MANAGEMENT
    // =====================================

    const studentModal = $("student-modal");
    const studentForm = $("student-form");

    let studentsData = [];


    // LOAD STUDENTS

    async function loadStudents() {

        const tbody = $("student-table-body");

        tbody.innerHTML = `
            <tr>
                <td colspan="7">Loading students...</td>
            </tr>
        `;

        try {

            studentsData = await apiRequest("/api/students");

            $("student-total").textContent =
                studentsData.length + " Records";

            displayStudents(studentsData);

        } catch (error) {

            console.error("Student API error:", error);

            tbody.innerHTML = `
                <tr>
                    <td colspan="7">
                        Unable to load students: ${error.message}
                    </td>
                </tr>
            `;
        }
    }


    // DISPLAY STUDENTS

    function displayStudents(students) {

        const tbody = $("student-table-body");

        tbody.innerHTML = "";

        if (!students.length) {

            tbody.innerHTML = `
                <tr>
                    <td colspan="7">No student records found.</td>
                </tr>
            `;

            return;
        }

        students.forEach(student => {

            const row = document.createElement("tr");

            const values = [
                student.student_id,
                student.full_name,
                student.email,
                student.branch,
                student.cgpa ?? "-",
                student.graduation_year
            ];

            values.forEach(value => {

                const cell = document.createElement("td");
                cell.textContent = value ?? "-";

                row.appendChild(cell);

            });

            const actions = document.createElement("td");

            const editButton = document.createElement("button");

            editButton.textContent = "Edit";
            editButton.className = "edit-btn";

            editButton.addEventListener("click", () => {
                editStudent(student);
            });

            const deleteButton = document.createElement("button");

            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-btn";

            deleteButton.addEventListener("click", () => {
                deleteStudent(student.student_id);
            });

            actions.append(editButton, deleteButton);

            row.appendChild(actions);
            tbody.appendChild(row);

        });

    }


    // SEARCH STUDENTS

    $("student-search").addEventListener("input", function () {

        const searchValue = this.value.toLowerCase().trim();

        const filteredStudents = studentsData.filter(student => {

            return (
                String(student.student_id).includes(searchValue) ||
                String(student.full_name || "").toLowerCase().includes(searchValue) ||
                String(student.email || "").toLowerCase().includes(searchValue) ||
                String(student.branch || "").toLowerCase().includes(searchValue)
            );

        });

        displayStudents(filteredStudents);

    });


    // =====================================
    // ADD STUDENT
    // =====================================

    $("add-student-btn").addEventListener("click", () => {

        studentForm.reset();

        $("student-id").value = "";

        $("modal-title").textContent = "Add New Student";

        $("save-student-btn").textContent = "Save Student";

        studentModal.classList.remove("hidden");

    });


    // =====================================
    // EDIT STUDENT
    // =====================================

    function editStudent(student) {

        $("student-id").value = student.student_id;
        $("full-name").value = student.full_name;
        $("email").value = student.email;
        $("branch").value = student.branch;
        $("cgpa").value = student.cgpa ?? "";
        $("graduation-year").value = student.graduation_year;

        $("modal-title").textContent = "Edit Student";

        $("save-student-btn").textContent = "Update Student";

        studentModal.classList.remove("hidden");

    }


    // =====================================
    // SAVE / UPDATE STUDENT
    // =====================================

    studentForm.addEventListener("submit", async event => {

        event.preventDefault();

        const studentId = $("student-id").value;

        const student = {

            full_name: $("full-name").value.trim(),

            email: $("email").value.trim(),

            branch: $("branch").value,

            cgpa: Number($("cgpa").value),

            graduation_year: Number(
                $("graduation-year").value
            )

        };

        if (!student.full_name || !student.email || !student.branch) {

            alert("Please complete all required fields.");

            return;
        }

        if (
            !Number.isFinite(student.cgpa) ||
            student.cgpa < 0 ||
            student.cgpa > 10
        ) {

            alert("CGPA must be between 0 and 10.");

            return;
        }

        if (
            !Number.isInteger(student.graduation_year) ||
            student.graduation_year < 2000 ||
            student.graduation_year > 2100
        ) {

            alert("Enter a valid graduation year.");

            return;
        }

        const saveButton = $("save-student-btn");

        saveButton.disabled = true;

        try {

            if (studentId) {

                await apiRequest(`/api/students/${studentId}`, {

                    method: "PUT",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(student)

                });

                alert("Student updated successfully!");

            } else {

                await apiRequest("/api/students", {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(student)

                });

                alert("Student registered successfully!");

            }

            closeStudentModal();

            await loadStudents();

            await loadStats();

        } catch (error) {

            alert(error.message);

        } finally {

            saveButton.disabled = false;

        }

    });


    // =====================================
    // DELETE STUDENT
    // =====================================

    async function deleteStudent(studentId) {

        const confirmDelete = confirm(
            "Are you sure you want to delete this student?"
        );

        if (!confirmDelete) return;

        try {

            await apiRequest(`/api/students/${studentId}`, {

                method: "DELETE"

            });

            alert("Student deleted successfully!");

            await loadStudents();

            await loadStats();

        } catch (error) {

            alert(error.message);

        }
    }


    // =====================================
    // CLOSE STUDENT MODAL
    // =====================================

    function closeStudentModal() {

        studentModal.classList.add("hidden");

        studentForm.reset();

    }

    $("close-modal").addEventListener(
        "click",
        closeStudentModal
    );

    $("cancel-modal").addEventListener(
        "click",
        closeStudentModal
    );

    studentModal.addEventListener("click", event => {

        if (event.target === studentModal) {
            closeStudentModal();
        }

    });


    // =====================================
    // COMPANY DIRECTORY
    // =====================================

    async function loadCompanies() {

        const container = $("company-list");

        container.innerHTML = `
            <div class="empty-message">Loading companies...</div>
        `;

        try {

            const companies = await apiRequest("/api/companies");

            container.innerHTML = "";

            $("company-total").textContent =
                companies.length + " Companies";

            if (!companies.length) {

                container.innerHTML = `
                    <div class="empty-message">
                        No companies found.
                    </div>
                `;

                return;
            }

            companies.forEach(company => {

                const card = document.createElement("div");

                card.className = "data-card";

                const symbol = document.createElement("div");

                symbol.className = "company-symbol";

                symbol.textContent =
                    (company.company_name || "C")
                    .charAt(0).toUpperCase();

                const heading = document.createElement("h3");

                heading.textContent = company.company_name;

                const location = document.createElement("p");

                location.textContent =
                    "⌖  " + (company.location || "Not specified");

                const industry = document.createElement("p");

                industry.textContent =
                    "Industry: " + (company.industry || "Not specified");

                card.append(
                    symbol,
                    heading,
                    location,
                    industry
                );

                container.appendChild(card);

            });

        } catch (error) {

            console.error("Company API error:", error);

            container.innerHTML = `
                <div class="empty-message">
                    Unable to load companies: ${error.message}
                </div>
            `;

        }
    }


    // =====================================
    // JOB LISTINGS
    // =====================================

    async function loadJobs() {

        const container = $("job-list");

        container.innerHTML = `
            <div class="empty-message">
                Loading opportunities...
            </div>
        `;

        try {

            const jobs = await apiRequest("/api/jobs");

            container.innerHTML = "";

            $("job-total").textContent =
                jobs.length + " Opportunities";

            if (!jobs.length) {

                container.innerHTML = `
                    <div class="empty-message">
                        No job opportunities available.
                    </div>
                `;

                return;
            }

            jobs.forEach(job => {

                const card = document.createElement("article");

                card.className = "job-card";

                const tag = document.createElement("span");

                tag.className = "job-tag";

                tag.textContent = "PLACEMENT OPPORTUNITY";

                const heading = document.createElement("h3");

                heading.textContent = job.job_title;

                const company = document.createElement("p");

                company.className = "job-company";

                company.textContent = job.company_name;

                const details = document.createElement("div");

                details.className = "job-details";

                const fields = [

                    "Package: " + (job.package_lpa ?? "-") + " LPA",

                    "Location: " + (job.job_location || "-"),

                    "Minimum CGPA: " + (job.min_cgpa ?? "-"),

                    "Deadline: " + formatDate(job.deadline)

                ];

                fields.forEach(value => {

                    const item = document.createElement("span");

                    item.textContent = value;

                    details.appendChild(item);

                });

                card.append(
                    tag,
                    heading,
                    company,
                    details
                );

                container.appendChild(card);

            });

        } catch (error) {

            console.error("Jobs API error:", error);

            container.innerHTML = `
                <div class="empty-message">
                    Unable to load jobs: ${error.message}
                </div>
            `;

        }
    }


    
// =====================================
// APPLICATION TRACKING
// =====================================

let allApplications = [];
async function loadApplications() {

    const tbody = document.getElementById(
        "application-table-body"
    );

    tbody.innerHTML = `
        <tr><td colspan="7">Loading applications...</td></tr>
    `;

    try {

        // Fetch existing students and jobs
        const [students, jobs, applications] =
            await Promise.all([
                apiRequest("/api/students"),
                apiRequest("/api/jobs"),
                apiRequest("/api/applications")
            ]);

        // Populate student dropdown
        const studentSelect = document.getElementById(
            "application-student"
        );

        studentSelect.innerHTML =
            '<option value="">Choose a student</option>';

        students.forEach(student => {

            const option = document.createElement("option");

            option.value = student.student_id;
            option.textContent =
                student.full_name + " (ID: " +
                student.student_id + ")";

            studentSelect.appendChild(option);

        });

        // Populate job dropdown
        const jobSelect = document.getElementById(
            "application-job"
        );

        jobSelect.innerHTML =
            '<option value="">Choose a job</option>';

        jobs.forEach(job => {

            const option = document.createElement("option");

            option.value = job.job_id;

            option.textContent =
                job.job_title + " - " +
                job.company_name;

            jobSelect.appendChild(option);

        });

        // Add live eligibility checking
            checkApplicationEligibility();

        // Update application count
        document.getElementById(
            "application-total"
        ).textContent = applications.length +
            " Applications";

        // Display records
        // Store all application records
        allApplications = applications;

        // Display records
        displayApplications(allApplications);

    } catch (error) {

        console.error(error);

        tbody.innerHTML = `
            <tr>
                <td colspan="7">
                    Unable to load applications.
                </td>
            </tr>
        `;
    }
}


// DISPLAY APPLICATION RECORDS

function displayApplications(applications) {

    const tbody = document.getElementById(
        "application-table-body"
    );

    tbody.innerHTML = "";

    if (applications.length === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="7">
                    No application records available.
                </td>
            </tr>
        `;

        return;
    }

    applications.forEach(application => {

        const row = document.createElement("tr");

        const values = [
            application.application_id,
            application.student_name,
            application.job_title,
            application.company_name,
            formatDate(application.applied_at)
        ];

        values.forEach(value => {

            const cell = document.createElement("td");
            cell.textContent = value ?? "-";

            row.appendChild(cell);

        });

        // STATUS DROPDOWN

        const statusCell = document.createElement("td");

        const statusSelect = document.createElement("select");

        statusSelect.className = "application-status";

        [
            "Applied",
            "Shortlisted",
            "Rejected",
            "Selected"
        ].forEach(status => {

            const option = document.createElement("option");

            option.value = status;
            option.textContent = status;

            if (application.application_status === status) {
                option.selected = true;
            }

            statusSelect.appendChild(option);

        });

        statusSelect.addEventListener("change", async () => {

            try {

                await apiRequest(
                    `/api/applications/${application.application_id}`,
                    {
                        method: "PUT",

                        headers: {
                            "Content-Type": "application/json"
                        },

                        body: JSON.stringify({
                            application_status: statusSelect.value
                        })
                    }
                );

                alert("Application status updated!");
                await loadStats();

            } catch (error) {

                alert(error.message);
                statusSelect.value =
                    application.application_status;

            }

        });

        statusCell.appendChild(statusSelect);
        row.appendChild(statusCell);

        // DELETE BUTTON

        const actionCell = document.createElement("td");

        const deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-btn";

        deleteButton.addEventListener("click", async () => {

            if (!confirm("Delete this application record?")) {
                return;
            }

            try {

                await apiRequest(
                    `/api/applications/${application.application_id}`,
                    {
                        method: "DELETE"
                    }
                );

                alert("Application deleted successfully!");

                await loadApplications();
                await loadStats();

            } catch (error) {

                alert(error.message);

            }

        });

        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);

        tbody.appendChild(row);

    });

}

// =====================================
// SEARCH AND FILTER APPLICATIONS
// =====================================

function filterApplications() {

    const searchValue = document.getElementById(
        "application-search"
    ).value.toLowerCase().trim();

    const selectedStatus = document.getElementById(
        "application-status-filter"
    ).value;

    const filteredApplications = allApplications.filter(
        application => {

            const matchesSearch =
                String(application.application_id)
                    .toLowerCase().includes(searchValue) ||

                String(application.student_name || "")
                    .toLowerCase().includes(searchValue) ||

                String(application.job_title || "")
                    .toLowerCase().includes(searchValue) ||

                String(application.company_name || "")
                    .toLowerCase().includes(searchValue);

            const matchesStatus =
                !selectedStatus ||
                application.application_status === selectedStatus;

            return matchesSearch && matchesStatus;
        }
    );

    displayApplications(filteredApplications);
}


// Search input event
document.getElementById("application-search")
    .addEventListener("input", filterApplications);


// Status filter event
document.getElementById("application-status-filter")
    .addEventListener("change", filterApplications);

// =====================================
// LIVE ELIGIBILITY CHECK
// =====================================

async function checkApplicationEligibility() {

    const studentId = $("application-student").value;
    const jobId = $("application-job").value;

    const feedback = $("eligibility-feedback");

    if (!studentId || !jobId) {
        feedback.textContent = "";
        return;
    }

    try {

        const [students, jobs] = await Promise.all([
            apiRequest("/api/students"),
            apiRequest("/api/jobs")
        ]);

        const student = students.find(
            s => String(s.student_id) === studentId
        );

        const job = jobs.find(
            j => String(j.job_id) === jobId
        );

        if (!student || !job) return;

        if (student.cgpa == null) {
            feedback.textContent =
                "CGPA unavailable. Update the student record.";
            feedback.style.color = "red";
        }
        else if (
            job.min_cgpa != null &&
            Number(student.cgpa) < Number(job.min_cgpa)
        ) {
            feedback.textContent =
                `Not eligible. Your CGPA: ${student.cgpa}; Required: ${job.min_cgpa}.`;
            feedback.style.color = "red";
        }
        else {
            feedback.textContent =
                "✓ Eligible to apply!";
            feedback.style.color = "green";
        }

    } catch (error) {

        feedback.textContent = "Unable to check eligibility.";
        feedback.style.color = "red";

    }
}

$("application-student").addEventListener(
    "change", checkApplicationEligibility
);

$("application-job").addEventListener(
    "change", checkApplicationEligibility
);

// SUBMIT NEW APPLICATION

document.getElementById("application-form")
    .addEventListener("submit", async function(event) {

        event.preventDefault();

        const studentId = document.getElementById(
            "application-student"
        ).value;

        const jobId = document.getElementById(
            "application-job"
        ).value;

        const button = document.getElementById(
            "submit-application-btn"
        );

        const feedback = document.getElementById(
            "application-feedback"
        );

        button.disabled = true;

        try {

            const result = await apiRequest(
                "/api/applications",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        student_id: Number(studentId),
                        job_id: Number(jobId)
                    })
                }
            );

            feedback.textContent = result.message;
            feedback.style.color = "green";

            this.reset();

            await loadApplications();
            await loadStats();

        } catch (error) {

            feedback.textContent = error.message;
            feedback.style.color = "red";

        } finally {

            button.disabled = false;

        }

    });

    // =====================================
    // DATE FORMATTING
    // =====================================

    function formatDate(value) {

        if (!value) return "Not specified";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return value;
        }

        return date.toLocaleDateString("en-IN", {

            day: "numeric",

            month: "short",

            year: "numeric",

            timeZone: "UTC"

        });
    }


    // =====================================
    // INITIALIZE APPLICATION
    // =====================================

    showPage("dashboard");

});