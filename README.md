# CampusConnect – Campus Placement Management System

## Project Overview

CampusConnect is a web-based Campus Placement Management System developed using Flask and MySQL. It provides a centralised platform to manage student information, company details, job opportunities and placement applications.

## Features

- **Dashboard:** Displays placement statistics and application status summaries.
- **Student Management:** Add, view, update and delete student records.
- **Company Management:** Maintain company information.
- **Job Management:** Manage available job listings and eligibility criteria.
- **Application Management:** Submit, view, update and delete placement applications.
- **Eligibility Checking:** Checks student CGPA against job eligibility requirements.
- **Search and Filtering:** Search applications and filter them by status.
- **Interactive Dashboard:** Navigate directly to applications using status summary cards.

## Technologies Used

- Python
- Flask
- MySQL
- HTML5
- CSS3
- JavaScript

## Project Structure

```text
CampusConnect/
│
├── app.py
├── requirements.txt
├── .gitignore
│
├── templates/
│   └── index.html
│
└── static/
    ├── style.css
    └── script.js
```

## Installation and Setup

1. Clone the repository:

   `git clone https://github.com/AninditaGanguly07/Campus-Connect.git`

2. Navigate to the project directory:

   `cd Campus-Connect`

3. Create and activate a virtual environment:

   `python -m venv venv`

4. Install dependencies:

   `pip install -r requirements.txt`

5. Configure the MySQL database and update the database connection settings using your local environment configuration.

6. Run the Flask application:

   `python app.py`

7. Open the local application in your browser using the address displayed in the terminal.

## Database

The application uses MySQL for storing student, company, job and application information.

The database must be configured locally before running the application.

## Author

Anindita Ganguly

## Repository

https://github.com/AninditaGanguly07/Campus-Connect