# QuickStock Solutions

Progetto conclusivo del corso "Sviluppo backend con NodeJS ed Express"

## 📌 Specifiche del Progetto

### 📦 Creazione di una Piattaforma di Gestione Ordini e Inventario

QuickStock Solutions è un'azienda che si occupa della distribuzione di prodotti per ufficio su scala nazionale. Per ottimizzare i propri processi logistici, ha deciso di sviluppare una piattaforma digitale che consenta una gestione efficiente degli ordini dei clienti e del magazzino.

Il sistema dovrà gestire:
- 🔐 La registrazione e autenticazione sicura degli utenti tramite JWT.
- 📋 L'inserimento, aggiornamento, eliminazione e visualizzazione dei prodotti a magazzino.
- 📝 La creazione e il tracciamento degli ordini.
- 💳 L'integrazione con sistemi esterni per pagamento e spedizione.
- ⚡ La gestione in tempo reale degli aggiornamenti sugli ordini tramite WebSockets.

La piattaforma deve essere affidabile, veloce e scalabile, supportando una crescita importante del volume di dati e richieste.

### 🚀 Valore aggiunto del progetto

Con questo progetto metterai in pratica tutte le principali competenze backend moderne, dall'implementazione di API RESTful sicure ed efficienti fino alla gestione real-time delle comunicazioni. Ti allenerai a costruire sistemi scalabili e strutturati, esattamente come richiesto nel mondo delle applicazioni professionali ad alte prestazioni.

### ✅ Requisiti di alto livello

- 🖥️ **Server backend Node.js con Express**: implementare un'applicazione server stabile e ben organizzata.
- 🔑 **Sistema di autenticazione JWT**: proteggere le rotte sensibili e gestire la sicurezza degli utenti.
- 🔗 **API RESTful**: creare endpoint per la gestione di utenti, ordini e inventario seguendo buone pratiche REST.
- 🗄️ **Integrazione di database**: utilizzare un database (es. MongoDB o SQL) per salvare dati persistenti relativi a prodotti, scorte e ordini.
- ⚙️ **CRUD completo su prodotti**: permettere di creare, leggere, aggiornare ed eliminare prodotti dal catalogo.
- 📊 **Tracciamento ordini**: registrare, aggiornare e gestire lo stato degli ordini (es. "In preparazione", "Spedito", "Consegnato").
- 🔔 **WebSockets per notifiche in tempo reale**: inviare aggiornamenti agli operatori quando un ordine cambia stato.
- 🛡️ **Sicurezza**: gestire con attenzione i dati sensibili, implementare controlli di accesso e validazione degli input.
- 📈 **Scalabilità**: progettare il sistema tenendo in considerazione la possibilità di gestire carichi elevati di richieste contemporanee.
- 💻 **Interfaccia minimale per i dipendenti**: creare delle semplici pagine o API accessibili con strumenti come Postman o frontend base, per gestire ordini e magazzino.

## 🚀 Quick Start

### 📋 Prerequisites
- **Node.js** 18.x+ 
- **Docker** (for MySQL database)
- **Git** (for cloning)

### ⚡ Installation

```bash
# 1. Clone the repository
git clone <repository-url>
cd profession-ai-web-development-gestione-ordini-inventario

# 2. Install dependencies
npm install

# 3. Start MySQL with Docker
docker run --name mysql-quickstock -e MYSQL_ROOT_PASSWORD=rootpassword -p 3306:3306 -d mysql:latest

# 4. Create database and setup tables
# Wait a few seconds for MySQL to start, then:
docker exec -it mysql-quickstock mysql -u root -prootpassword -e "CREATE DATABASE quickstock;"
docker cp ddl.sql mysql-quickstock:/tmp/ddl.sql
docker exec -it mysql-quickstock bash -c "mysql -u root -prootpassword --database=quickstock < /tmp/ddl.sql"
docker cp dml.sql mysql-quickstock:/tmp/dml.sql
docker exec -it mysql-quickstock bash -c "mysql -u root -prootpassword --database=quickstock < /tmp/dml.sql"

# 5. Configure environment variables
# The .env file is already configured for local development
# Verify the database credentials match your Docker setup
cat .env

# 6. Start development server
npm run dev
```

🔗 **For detailed setup instructions, see [SETUP.md](./SETUP.md)**

### 🌐 API Endpoints
- **Base URL**: `http://localhost:3000`
- **Health Check**: `http://localhost:3000/health`
- **API Documentation**: `http://localhost:3000/api/docs`
- **User Interface Page**: `http://localhost:3000/user-interface`

#### Core Endpoints
- **Users**: `/api/users` - Technical user management (admin functions)
- **Customers**: `/api/customers` - Customer management and authentication
- **Products**: `/api/products` - Product catalog and inventory management
- **Orders**: `/api/orders` - Order creation, tracking and management
- **Payments**: `/api/payments` - Payment processing integration
- **Shipments**: `/api/shipments` - Shipment tracking and management

## 📚 Documentation

- **[Setup Guide](./SETUP.md)** - Detailed installation and configuration instructions
- **[Order Lifecycle](./ORDER_LIFECYCLE.md)** - Complete order lifecycle documentation with payment and shipping integrations
- **[API Documentation](http://localhost:3000/api/docs)** - Interactive OpenAPI documentation (available when server is running)

### ⚠️ Nota sulla Documentazione

La documentazione tecnica (`ORDER_LIFECYCLE.md`) e la specifica OpenAPI (`api-documentation.json`) sono state generate con l'ausilio di strumenti di intelligenza artificiale. Sebbene siano state verificate e corrette, potrebbero contenere imprecisioni o errori. Si consiglia di fare riferimento al codice sorgente come fonte definitiva in caso di dubbi o discrepanze.

## 📌 QuickStock Solutions - Credits & Informazioni sul progetto

### 👨‍💻 Sviluppo Frontend e Backend

L'implementazione backend (TypeScript), i file di interfaccia (HTML/CSS), gli script di database (SQL) e la collection Postman per il testing delle API sono state sviluppate da **Alberto Gelmi**, nell’ambito di un progetto realizzato per un **master in Web Development** erogato da [Profession AI](https://profession.ai/).

Il codice è stato scritto manualmente e riflette le competenze acquisite durante il percorso formativo.

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

### What this means:
- ✅ **Commercial use** - You can use this code in commercial projects
- ✅ **Modification** - You can modify and adapt the code
- ✅ **Distribution** - You can distribute the code
- ✅ **Private use** - You can use it privately
- ⚠️ **Attribution required** - You must include the copyright notice

---

© 2025 – Questo progetto è a scopo dimostrativo e didattico.
