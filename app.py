from flask import Flask, jsonify, request, render_template
import mysql.connector
import os
from datetime import date, datetime

app = Flask(__name__)


# =====================================
# DATABASE CONNECTION
# =====================================

def get_db_connection():
    try:
        db = mysql.connector.connect(
            host="localhost",
            user="root",
            password=os.getenv("DB_PASSWORD"),
            database="campus_placement_db"
        )
        return db

    except mysql.connector.Error as e:
        app.logger.error("DATABASE CONNECTION ERROR: %s", e)
        raise


# =====================================
# UNIQUE STUDENT COUNT
# =====================================

def get_unique_student_count(cursor):
    cursor.execute("""
        SELECT COUNT(*) AS total
        FROM (
            SELECT
                LOWER(TRIM(full_name)) AS student_name,
                UPPER(TRIM(branch)) AS student_branch,
                cgpa,
                graduation_year
            FROM students
            GROUP BY
                LOWER(TRIM(full_name)),
                UPPER(TRIM(branch)),
                cgpa,
                graduation_year
        ) AS unique_students
    """)

    return cursor.fetchone()["total"]


# =====================================
# HOME PAGE
# =====================================

@app.route("/")
def home():
    return render_template("index.html")


# =====================================
# DASHBOARD STATISTICS API
# =====================================

@app.route("/api/stats", methods=["GET"])
def dashboard_stats():

    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    try:

        # Count unique students
        students = get_unique_student_count(cursor)

        # Count companies
        cursor.execute("""
            SELECT COUNT(*) AS total
            FROM companies
        """)
        companies = cursor.fetchone()["total"]

        # Count jobs
        cursor.execute("""
            SELECT COUNT(*) AS total
            FROM jobs
        """)
        jobs = cursor.fetchone()["total"]

        # Count applications by status
        cursor.execute("""
            SELECT
                COUNT(CASE
                    WHEN application_status = 'Applied'
                    THEN 1 END) AS applied,

                COUNT(CASE
                    WHEN application_status = 'Shortlisted'
                    THEN 1 END) AS shortlisted,

                COUNT(CASE
                    WHEN application_status = 'Selected'
                    THEN 1 END) AS selected,

                COUNT(CASE
                    WHEN application_status = 'Rejected'
                    THEN 1 END) AS rejected,

                COUNT(*) AS total

            FROM applications
        """)

        application_data = cursor.fetchone()

        applications = application_data["total"]

        return jsonify({

            "students": students,
            "companies": companies,
            "jobs": jobs,
            "applications": applications,

            "applied": application_data["applied"],
            "shortlisted": application_data["shortlisted"],
            "selected": application_data["selected"],
            "rejected": application_data["rejected"]

        })

    except mysql.connector.Error as e:

        app.logger.exception("Dashboard statistics error")
        return jsonify({"error": str(e)}), 500

    finally:

        cursor.close()
        db.close()

# =====================================
# STUDENT VALIDATION
# =====================================

def validate_student_data(data):

    required = [
        "full_name",
        "email",
        "branch",
        "cgpa",
        "graduation_year"
    ]

    for field in required:
        if data.get(field) is None or str(data[field]).strip() == "":
            return None, f"{field.replace('_', ' ').title()} is required."

    try:
        cgpa = float(data["cgpa"])
        graduation_year = int(data["graduation_year"])

    except (ValueError, TypeError):
        return None, "Enter valid CGPA and graduation year."

    if not 0 <= cgpa <= 10:
        return None, "CGPA must be between 0 and 10."

    if not 2000 <= graduation_year <= 2100:
        return None, "Enter a valid graduation year."

    email = str(data["email"]).strip().lower()

    if "@" not in email or "." not in email.split("@")[-1]:
        return None, "Enter a valid email address."

    return (
        str(data["full_name"]).strip(),
        email,
        str(data["branch"]).strip(),
        cgpa,
        graduation_year
    ), None


# =====================================
# GET ALL STUDENTS
# =====================================

@app.route("/api/students", methods=["GET"])
def get_students():

    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    try:
        # Display only the earliest record for each
        # matching student profile.
        # Existing database records are NOT deleted.

        cursor.execute("""
            SELECT
                s.student_id,
                s.full_name,
                s.email,
                s.branch,
                s.cgpa,
                s.graduation_year

            FROM students s

            WHERE NOT EXISTS (

                SELECT 1
                FROM students earlier

                WHERE
                    LOWER(TRIM(earlier.full_name)) =
                    LOWER(TRIM(s.full_name))

                    AND UPPER(TRIM(earlier.branch)) =
                    UPPER(TRIM(s.branch))

                    AND earlier.cgpa <=> s.cgpa

                    AND earlier.graduation_year <=>
                    s.graduation_year

                    AND earlier.student_id < s.student_id
            )

            ORDER BY s.student_id
        """)

        return jsonify(cursor.fetchall())

    except mysql.connector.Error as e:
        app.logger.exception("Student loading error")
        return jsonify({"error": str(e)}), 500

    finally:
        cursor.close()
        db.close()


# =====================================
# ADD STUDENT
# =====================================

@app.route("/api/students", methods=["POST"])
def add_student():

    data = request.get_json(silent=True) or {}

    values, error = validate_student_data(data)

    if error:
        return jsonify({"error": error}), 400

    db = get_db_connection()
    cursor = db.cursor()

    try:
        cursor.execute("""
            INSERT INTO students
            (
                full_name,
                email,
                branch,
                cgpa,
                graduation_year
            )

            VALUES (%s, %s, %s, %s, %s)
        """, values)

        db.commit()

        return jsonify({
            "message": "Student added successfully!",
            "student_id": cursor.lastrowid
        }), 201

    except mysql.connector.IntegrityError:
        db.rollback()

        return jsonify({
            "error": "This email address already exists."
        }), 409

    except mysql.connector.Error as e:
        db.rollback()
        app.logger.exception("Add student error")
        return jsonify({"error": str(e)}), 500

    finally:
        cursor.close()
        db.close()


# =====================================
# UPDATE STUDENT
# =====================================

@app.route("/api/students/<int:student_id>", methods=["PUT"])
def update_student(student_id):

    data = request.get_json(silent=True) or {}

    values, error = validate_student_data(data)

    if error:
        return jsonify({"error": error}), 400

    db = get_db_connection()
    cursor = db.cursor()

    try:
        cursor.execute("""
            SELECT student_id
            FROM students
            WHERE student_id = %s
        """, (student_id,))

        if cursor.fetchone() is None:
            return jsonify({
                "error": "Student not found."
            }), 404

        cursor.execute("""
            UPDATE students

            SET
                full_name = %s,
                email = %s,
                branch = %s,
                cgpa = %s,
                graduation_year = %s

            WHERE student_id = %s
        """, (*values, student_id))

        db.commit()

        return jsonify({
            "message": "Student updated successfully!"
        })

    except mysql.connector.IntegrityError:
        db.rollback()

        return jsonify({
            "error": "This email address is already registered."
        }), 409

    except mysql.connector.Error as e:
        db.rollback()
        app.logger.exception("Update student error")
        return jsonify({"error": str(e)}), 500

    finally:
        cursor.close()
        db.close()


# =====================================
# DELETE STUDENT
# =====================================

@app.route("/api/students/<int:student_id>", methods=["DELETE"])
def delete_student(student_id):

    db = get_db_connection()
    cursor = db.cursor()

    try:
        cursor.execute("""
            DELETE FROM students
            WHERE student_id = %s
        """, (student_id,))

        if cursor.rowcount == 0:
            db.rollback()

            return jsonify({
                "error": "Student not found."
            }), 404

        db.commit()

        return jsonify({
            "message": "Student deleted successfully!"
        })

    except mysql.connector.IntegrityError:
        db.rollback()

        return jsonify({
            "error": "This student has linked applications. Remove or reassign those applications first."
        }), 409

    except mysql.connector.Error as e:
        db.rollback()
        app.logger.exception("Delete student error")
        return jsonify({"error": str(e)}), 500

    finally:
        cursor.close()
        db.close()


# =====================================
# COMPANIES API
# =====================================

@app.route("/api/companies", methods=["GET"])
def get_companies():

    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                company_id,
                company_name,
                location,
                industry

            FROM companies

            ORDER BY company_id
        """)

        return jsonify(cursor.fetchall())

    except mysql.connector.Error as e:
        app.logger.exception("Company loading error")
        return jsonify({"error": str(e)}), 500

    finally:
        cursor.close()
        db.close()


# =====================================
# JOB LISTINGS API
# =====================================

@app.route("/api/jobs", methods=["GET"])
def get_jobs():

    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                j.job_id,
                j.job_title,
                j.package_lpa,
                j.min_cgpa,
                j.job_location,
                j.deadline,
                c.company_name

            FROM jobs j

            INNER JOIN companies c
            ON j.company_id = c.company_id

            ORDER BY j.job_id
        """)

        jobs = cursor.fetchall()

        return jsonify(jobs)

    except mysql.connector.Error as e:
        app.logger.exception("Job loading error")
        return jsonify({"error": str(e)}), 500

    finally:
        cursor.close()
        db.close()

# =====================================
# APPLICATION MANAGEMENT
# =====================================

@app.route("/api/applications", methods=["GET"])
def get_applications():

    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    try:
        cursor.execute("""
            SELECT
                a.application_id,
                a.student_id,
                s.full_name AS student_name,
                a.job_id,
                j.job_title,
                c.company_name,
                a.applied_at,
                a.application_status
            FROM applications a
            JOIN students s ON a.student_id = s.student_id
            JOIN jobs j ON a.job_id = j.job_id
            JOIN companies c ON j.company_id = c.company_id
            ORDER BY a.applied_at DESC
        """)

        return jsonify(cursor.fetchall())

    except mysql.connector.Error as e:
        app.logger.exception("Application query failed")
        return jsonify({"error": "Could not load applications."}), 500

    finally:
        cursor.close()
        db.close()


# SUBMIT APPLICATION
@app.route("/api/applications", methods=["POST"])
def add_application():

    data = request.get_json(silent=True) or {}

    student_id = data.get("student_id")
    job_id = data.get("job_id")

    if not student_id or not job_id:
        return jsonify({
            "error": "Please select both a student and a job."
        }), 400

    db = get_db_connection()
    cursor = db.cursor(dictionary=True)

    try:
        
        # Verify student and retrieve CGPA
        cursor.execute("""
            SELECT student_id, cgpa
            FROM students
            WHERE student_id = %s
            """, (student_id,))

        student = cursor.fetchone()

        if not student:
            return jsonify({
                "error": "Student not found."
            }), 404

        # Verify job and retrieve minimum CGPA
        cursor.execute("""
            SELECT job_id, min_cgpa
            FROM jobs
            WHERE job_id = %s
            """, (job_id,))

        job = cursor.fetchone()

        if not job:
            return jsonify({
                "error": "Job opportunity not found."
            }), 404


        # Check student CGPA availability
        if student["cgpa"] is None:
            return jsonify({
                "error": "Student CGPA is not available. Update the student record first."
            }), 400


        # Check placement eligibility
        if (
            job["min_cgpa"] is not None
            and float(student["cgpa"]) < float(job["min_cgpa"])
        ):
            return jsonify({
                "error": (
                    f"Not eligible! Student CGPA is {student['cgpa']}, "
                    f"but this job requires a minimum CGPA of {job['min_cgpa']}."
                )
            }), 403

        # Prevent duplicate applications
        cursor.execute("""
            SELECT application_id
            FROM applications
            WHERE student_id = %s AND job_id = %s
        """, (student_id, job_id))

        if cursor.fetchone():
            return jsonify({
                "error": "This student has already applied for this job."
            }), 409

        cursor.execute("""
            INSERT INTO applications
                (student_id, job_id, application_status)
            VALUES (%s, %s, 'Applied')
        """, (student_id, job_id))

        db.commit()

        return jsonify({
            "message": "Application submitted successfully!",
            "application_id": cursor.lastrowid
        }), 201

    except mysql.connector.Error:
        db.rollback()
        app.logger.exception("Application submission failed")
        return jsonify({"error": "Could not submit application."}), 500

    finally:
        cursor.close()
        db.close()


# UPDATE APPLICATION STATUS
@app.route("/api/applications/<int:application_id>", methods=["PUT"])
def update_application(application_id):

    data = request.get_json(silent=True) or {}
    status = data.get("application_status")

    allowed_statuses = [
        "Applied",
        "Shortlisted",
        "Rejected",
        "Selected"
    ]

    if status not in allowed_statuses:
        return jsonify({"error": "Invalid application status."}), 400

    db = get_db_connection()
    cursor = db.cursor()

    try:

        cursor.execute("""
            UPDATE applications
            SET application_status = %s
            WHERE application_id = %s
        """, (status, application_id))

        if cursor.rowcount == 0:
            cursor.execute("""
                SELECT application_id
                FROM applications
                WHERE application_id = %s
            """, (application_id,))

            if not cursor.fetchone():
                return jsonify({"error": "Application not found."}), 404

        db.commit()

        return jsonify({
            "message": "Application status updated successfully!"
        })

    except mysql.connector.Error:
        db.rollback()
        app.logger.exception("Application status update failed")
        return jsonify({"error": "Could not update application status."}), 500

    finally:
        cursor.close()
        db.close()


# DELETE APPLICATION
@app.route("/api/applications/<int:application_id>", methods=["DELETE"])
def delete_application(application_id):

    db = get_db_connection()
    cursor = db.cursor()

    try:

        cursor.execute("""
            DELETE FROM applications
            WHERE application_id = %s
        """, (application_id,))

        if cursor.rowcount == 0:
            return jsonify({"error": "Application not found."}), 404

        db.commit()

        return jsonify({
            "message": "Application deleted successfully!"
        })

    except mysql.connector.Error:
        db.rollback()
        app.logger.exception("Application deletion failed")
        return jsonify({"error": "Could not delete application."}), 500

    finally:
        cursor.close()
        db.close()

# =====================================
# RUN FLASK APPLICATION
# =====================================

if __name__ == "__main__":
    app.run(debug=True)