# 🔄 Ciclo di Vita degli Ordini - QuickStock Solutions

Questo documento descrive in dettaglio il ciclo di vita completo di un ordine nel sistema QuickStock Solutions, dalla creazione del carrello fino alla consegna finale, incluse le integrazioni con sistemi esterni per pagamenti e spedizioni.

---

## 📋 Indice

1. [Premesse Fondamentali](#premesse-fondamentali)
2. [Stati dell'Ordine](#stati-dellordine)
3. [Gestione dello Stock](#gestione-dello-stock)
4. [Fasi del Ciclo di Vita](#fasi-del-ciclo-di-vita)
   - [1. Creazione del Carrello (CART)](#1-creazione-del-carrello-cart)
   - [2. Checkout e Validazione (CART → RESERVED)](#2-checkout-e-validazione-cart--reserved)
   - [3. Pagamento e Conferma (RESERVED → NEW)](#3-pagamento-e-conferma-reserved--new)
   - [4. Elaborazione Ordine (NEW → PROCESSING)](#4-elaborazione-ordine-new--processing)
   - [5. Spedizione Ordine (PROCESSING → SHIPPED)](#5-spedizione-ordine-processing--shipped)
   - [6. Consegna Ordine (SHIPPED → DELIVERED)](#6-consegna-ordine-shipped--delivered)
   - [7. Annullamento Ordine (→ CANCELLED)](#7-annullamento-ordine--cancelled)
   - [8. Consultazione e Reportistica](#8-consultazione-e-reportistica)
5. [Riepilogo Flusso Completo](#riepilogo-flusso-completo)
6. [Notifiche Real-Time WebSocket](#notifiche-real-time-websocket)
7. [Integrazioni con Sistemi Esterni](#integrazioni-con-sistemi-esterni)
   - [Integrazione Pagamenti](#integrazione-pagamenti)
   - [Integrazione Spedizioni](#integrazione-spedizioni)
8. [Sicurezza e Best Practices](#sicurezza-e-best-practices)

---

## 🎯 Premesse Fondamentali

### Principi di Base

- **Modello del Carrello**: Il carrello del cliente è gestito come un ordine nello stato iniziale `CART`
- **Autenticazione Differenziata**: 
  - **Users** (operatori backoffice): richiedono JWT + middleware `domainRestriction` (localhost only)
  - **Customers** (clienti finali): richiedono JWT per operazioni sul proprio profilo
- **Transazionalità**: Tutte le operazioni critiche sono gestite in transazioni database per garantire consistenza
- **Idempotenza**: I webhook esterni sono progettati per gestire chiamate duplicate senza effetti collaterali

---

## 📊 Stati dell'Ordine

Il ciclo di vita di un ordine attraversa i seguenti stati:

```
CART → RESERVED → NEW → PROCESSING → SHIPPING → SHIPPED → DELIVERED
  ↓                                                            ↓
  └──────────────────────→ CANCELLED ←─────────────────────────┘
```

| Stato | Descrizione | Modificabile | Stock Impact |
|-------|-------------|--------------|--------------|
| **CART** | Carrello in costruzione | ✅ Sì | Nessuno |
| **RESERVED** | Stock riservato, in attesa di pagamento | ❌ No | `reserved_quantity += qty` |
| **NEW** | Pagamento confermato, pronto per elaborazione | ❌ No | Stock già riservato |
| **PROCESSING** | In elaborazione da operatore backoffice | ❌ No | Nessuno |
| **SHIPPING** | Spedizione creata, in preparazione | ❌ No | Nessuno |
| **SHIPPED** | Pacco consegnato al corriere | ❌ No | `available_quantity -= qty`<br>`reserved_quantity -= qty` |
| **DELIVERED** | Consegnato al cliente | ❌ No | Nessuno |
| **CANCELLED** | Ordine annullato | ❌ No | `reserved_quantity -= qty` (se era riservato) |

---

## 📦 Gestione dello Stock

Il sistema utilizza un meccanismo a due livelli per la gestione dell'inventario:

### Campi dell'Inventario

- **`available_quantity`**: Quantità fisica presente in magazzino
- **`reserved_quantity`**: Quantità già riservata da ordini in attesa di pagamento/spedizione
- **`available_to_sell`**: Quantità effettivamente acquistabile = `available_quantity - reserved_quantity`

### Momenti Chiave di Aggiornamento

| Fase | Operazione | Impatto |
|------|-----------|---------|
| **Checkout** | Riserva stock | `reserved_quantity += quantity_order` |
| **Pagamento Confermato** | Nessun cambio | Stock già riservato al checkout |
| **Spedizione Effettiva** | Decrementa stock | `available_quantity -= quantity_order`<br>`reserved_quantity -= quantity_order` |
| **Annullamento** | Libera riserva | `reserved_quantity -= quantity_order` |

### Gestione Race Conditions

La gestione delle race condition è risolta attraverso:
- **Query transazionali atomiche** durante il checkout
- **Verifica e aggiornamento** delle quantità in un'unica operazione database
- **Validazione RESERVED** che impedisce modifiche al carrello dopo la riserva

---

## 🛒 Fasi del Ciclo di Vita

### 1. Creazione del Carrello (CART)

#### 🎯 Obiettivo
Il cliente crea un carrello, aggiunge o modifica prodotti, e prepara l'ordine.

#### 🔐 Autenticazione
Tutte le operazioni richiedono cliente autenticato con token JWT.

#### 📡 API Coinvolte

| Endpoint | Metodo | Descrizione |
|----------|--------|-------------|
| `/api/orders` | POST | Crea nuovo ordine in stato CART. Se il cliente ha già un carrello attivo, restituisce quello esistente |
| `/api/orders/:id/items` | POST | Aggiunge un articolo al carrello |
| `/api/orders/:id/items/:itemId` | PUT | Aggiorna la quantità di un articolo nel carrello |
| `/api/orders/:id/items/:itemId` | DELETE | Rimuove un articolo dal carrello |
| `/api/orders/:id` | GET | Recupera lo stato e il contenuto corrente del carrello |

#### ⚙️ Note Operative

- ✅ Lo stato dell'ordine rimane `CART`
- ✅ Nessuna modifica al magazzino in questa fase
- ✅ Il frontend può mostrare la disponibilità: `available_to_sell = available_quantity - reserved_quantity`
- ✅ Il carrello è completamente modificabile
- ✅ Solo il cliente proprietario può modificare il proprio carrello

---

### 2. Checkout e Validazione (CART → RESERVED)

#### 🎯 Obiettivo
Validare la disponibilità dei prodotti, verificare l'indirizzo di spedizione e riservare lo stock prima del pagamento.

#### 📡 API Coinvolta

| Endpoint | Metodo | Descrizione |
|----------|--------|-------------|
| `/api/orders/:id/checkout` | POST | Valida il carrello, controlla disponibilità prodotti, valida indirizzo di spedizione, riserva stock e passa l'ordine a RESERVED |

#### 📥 Input Richiesto (Body)

```json
{
  "shippingAddress": {
    "firstName": "Mario",
    "lastName": "Rossi",
    "addressLine": "Via Roma 123",
    "city": "Milano",
    "postalCode": "20121",
    "province": "MI"
  }
}
```

#### 📤 Output - Successo Completo

```json
{
  "success": true,
  "valid": true,
  "unavailableProducts": [],
  "order": {
    "id": 123,
    "status": "RESERVED",
    "reservedAt": "2025-11-21T10:30:00Z"
  }
}
```

#### 📤 Output - Successo Parziale

```json
{
  "success": true,
  "valid": false,
  "unavailableProducts": [
    {
      "productCode": "PEN123",
      "availableToSell": 1,
      "requested": 3
    }
  ],
  "order": {
    "id": 123,
    "status": "RESERVED",
    "reservedAt": "2025-11-21T10:30:00Z"
  }
}
```

#### ⚙️ Note Operative

- ✅ **Prima e unica API** che richiede i dati dell'indirizzo di spedizione
- ✅ Validazione formato indirizzi italiani:
  - CAP: 5 cifre numeriche
  - Provincia: 2 caratteri letterali
  - Indirizzo: lunghezza minima + presenza numero civico
  - Città: lunghezza minima
- ✅ **Query transazionale atomica** per verificare disponibilità di tutti i prodotti
- ✅ Se tutti i prodotti sono disponibili → riserva stock e passa a `RESERVED`
- ✅ Se alcuni prodotti non sono disponibili → **successo parziale**:
  - Rimuove prodotti non disponibili dal carrello
  - Riserva solo i prodotti disponibili
  - Passa comunque a `RESERVED`
- ✅ Una volta in stato `RESERVED`, il carrello **non è più modificabile**
- ⚠️ Se il carrello viene modificato dopo essere stato `RESERVED`, torna automaticamente a `CART` e libera le quantità riservate

#### 🔒 Gestione Timeout

Gli ordini in stato `RESERVED` hanno un timeout (gestito da batch job):
- Se rimangono troppo tempo senza pagamento → tornano a `CART` e liberano `reserved_quantity`

---

### 3. Pagamento e Conferma (RESERVED → NEW)

#### 🎯 Obiettivo
Il cliente completa il pagamento tramite gateway esterno (Stripe, PayPal, etc.). Al pagamento confermato, l'ordine diventa ufficiale.

#### 📡 API Coinvolte

| Endpoint | Metodo | Descrizione | Chiamante |
|----------|--------|-------------|-----------|
| `/api/payments` | POST | Inizia la sessione di pagamento con il gateway esterno. Genera `transaction_id` e reindirizza al gateway | Customer |
| `/api/payments/webhook` | POST | Riceve conferma dal gateway esterno: `COMPLETED` o `FAILED` | Payment Provider |

#### ⚙️ Note Operative

- ✅ L'ordine **deve** essere in stato `RESERVED` per iniziare il pagamento
- ✅ **Pagamento fallito** (`FAILED`):
  - `payment_status = FAILED`
  - Stato ordine torna a `CART`
  - Libera `reserved_quantity`
- ✅ **Pagamento riuscito** (`COMPLETED`):
  - `payment_status = COMPLETED`
  - Stato ordine passa a `NEW`
  - `reserved_quantity` resta invariato (già riservato al checkout)
  - Salva `payment_provider`, `transaction_id`, `payment_date`
- ✅ Da questo momento l'ordine **non è più modificabile** e può essere elaborato dal backoffice
- ✅ In caso di errore dopo conferma pagamento → rollback transazionale completo
- 🚧 **TODO**: Implementare storno automatico per pagamenti confermati ma non elaborati

#### 🔔 Notifica WebSocket
Evento `order.paid` inviato a tutti gli utenti tecnici quando l'ordine passa a `NEW`.

---

### 4. Elaborazione Ordine (NEW → PROCESSING)

#### 🎯 Obiettivo
L'ordine viene preso in carico da un operatore del backoffice per verifica magazzino, picking e preparazione spedizione.

#### 🔐 Autenticazione
Solo **users** (operatori backoffice) con JWT + `domainRestriction`.

#### 📡 API Coinvolte

| Endpoint | Metodo | Descrizione |
|----------|--------|-------------|
| `/api/orders/:id/process` | PATCH | Aggiorna stato da NEW a PROCESSING e assegna l'ordine all'utente che lo prende in carico (`managed_by`) |
| `/api/orders/:id` | GET | Consultazione dello stato corrente e dettaglio ordine |

#### ⚙️ Note Operative

- ✅ Nessuna modifica al magazzino in questa fase
- ✅ Il campo `managed_by` viene valorizzato con l'ID dell'utente tecnico
- ✅ L'utente assegnato riceverà tutte le notifiche WebSocket relative a questo ordine
- ✅ Integrazione con sistemi interni di backoffice o gestione manuale

#### 🔔 Notifica WebSocket
Evento `order.processing` inviato all'utente tecnico che ha preso in carico l'ordine.

---

### 5. Spedizione Ordine (PROCESSING → SHIPPED)

#### 🎯 Obiettivo
Il magazzino prepara e spedisce la merce. Lo stock viene aggiornato definitivamente.

#### 📡 API Coinvolte

| Endpoint | Metodo | Descrizione |
|----------|--------|-------------|
| `/api/orders/:id/ship` | POST | Crea la spedizione con `carrier`, `tracking_code`, `shipment_date`. Passa ordine a SHIPPING |
| `/api/orders/:id/ship/sent` | PATCH | Conferma consegna al corriere. Passa a SHIPPED e aggiorna magazzino (`available -= qty`, `reserved -= qty`) |
| `/api/shipments?orderId=xxx` | GET | Recupera informazioni di spedizione per un ordine |

#### ⚙️ Note Operative - Fase SHIPPING

- ✅ Chiamata API esterna del corriere per creare la spedizione
- ✅ Ricezione `shipment_id`, `tracking_code`, `label_url`
- ✅ Salvataggio dati nella tabella `shipment`
- ✅ Stato ordine passa a `SHIPPING`
- ✅ **Nessuna modifica al magazzino** (ancora in preparazione)

#### ⚙️ Note Operative - Fase SHIPPED

- ✅ Conferma che il pacco è stato consegnato fisicamente al corriere
- ✅ **Aggiornamento definitivo del magazzino**:
  - `available_quantity -= quantity_order`
  - `reserved_quantity -= quantity_order`
- ✅ Stato ordine passa a `SHIPPED`
- ✅ Ordine ora completamente tracciabile dal cliente

#### 🔔 Notifica WebSocket
Evento `order.shipping` inviato all'utente tecnico che ha gestito l'ordine.

---

### 6. Consegna Ordine (SHIPPED → DELIVERED)

#### 🎯 Obiettivo
Il cliente riceve il pacco. Stato finale dell'ordine completato con successo.

#### 📡 API Coinvolta

| Endpoint | Metodo | Descrizione | Chiamante |
|----------|--------|-------------|-----------|
| `/api/shipments/webhook` | POST | Riceve aggiornamenti dal corriere. Quando il pacco è consegnato, passa stato a DELIVERED | Shipping Provider |

#### ⚙️ Note Operative

- ✅ Nessun impatto sul magazzino (già aggiornato alla spedizione)
- ✅ Aggiornamento automatico dello stato tramite webhook del corriere
- ✅ Possibile integrazione con sistema di feedback cliente

#### 🔔 Notifiche WebSocket
- Evento `order.delivered` all'utente tecnico che ha gestito l'ordine
- Possibile notifica anche al cliente finale

---

### 7. Annullamento Ordine (→ CANCELLED)

#### 🎯 Obiettivo
Annullare un ordine prima della spedizione e liberare lo stock riservato.

#### 📡 API Coinvolta

| Endpoint | Metodo | Descrizione |
|----------|--------|-------------|
| `/api/orders/:id/cancel` | POST | Marca ordine come CANCELLED e libera lo stock riservato |

#### ⚙️ Note Operative

- ✅ **Consentito solo** per stati `CART`, `RESERVED` o `NEW`
- ❌ **Non consentito** dopo lo stato `SHIPPED`
- ✅ Gestione stock per stato:
  - `CART`: Nessuna quantità riservata da liberare
  - `RESERVED` o `NEW`: Libera quantità riservate (`reserved_quantity -= quantity_order`)
- ✅ Eventuale rimborso gestito fuori dal sistema (manualmente o tramite gateway)
- 🚧 **TODO**: Implementare storno automatico per ordini già pagati

#### 🔔 Notifica WebSocket
Evento `order.cancelled` inviato all'utente tecnico che aveva preso in carico l'ordine (se assegnato).

---

### 8. Consultazione e Reportistica

#### 📡 API Disponibili

| Endpoint | Metodo | Descrizione | Accesso |
|----------|--------|-------------|---------|
| `/api/orders` | GET | Lista ordini con filtri per stato, cliente, data range. **NON** include ordini in stato CART | Users + Customers |
| `/api/orders/customer/:customerId` | GET | Lista ordini di un singolo cliente. **NON** include ordini in stato CART | Users + Customers |
| `/api/orders/:id` | GET | Dettaglio completo di un ordine specifico | Users + Customers |

#### ⚙️ Note Operative

- ✅ I carrelli (`CART`) sono visibili solo al cliente proprietario tramite GET `/api/orders/:id`
- ✅ Le liste ordini escludono automaticamente i carrelli per privacy e performance
- ✅ Filtri disponibili: stato, data creazione, data aggiornamento, cliente
- ✅ Paginazione implementata per performance su grandi volumi

---

## 📋 Riepilogo Flusso Completo

| Fase | Stato Iniziale | Stato Finale | API Principali | Azioni Database |
|------|----------------|--------------|----------------|-----------------|
| **Creazione carrello** | – | CART | POST `/api/orders`<br>POST `/api/orders/:id/items` | Inserimento ordine e articoli |
| **Checkout** | CART | RESERVED | POST `/api/orders/:id/checkout` | `reserved_quantity += qty`<br>Salva indirizzo spedizione |
| **Pagamento** | RESERVED | NEW | POST `/api/payments`<br>POST `/api/payments/webhook` | Salva dati pagamento |
| **Elaborazione** | NEW | PROCESSING | PATCH `/api/orders/:id/process` | `managed_by = user_id` |
| **Richiesta spedizione** | PROCESSING | SHIPPING | POST `/api/orders/:id/ship` | Crea record spedizione |
| **Spedizione effettiva** | SHIPPING | SHIPPED | PATCH `/api/orders/:id/ship/sent` | `available_quantity -= qty`<br>`reserved_quantity -= qty` |
| **Consegna** | SHIPPED | DELIVERED | POST `/api/shipments/webhook` | Aggiorna data consegna |
| **Annullamento** | CART/RESERVED/NEW | CANCELLED | POST `/api/orders/:id/cancel` | `reserved_quantity -= qty`<br>(se RESERVED/NEW) |

---

## 🔔 Notifiche Real-Time WebSocket

Il sistema genera eventi WebSocket per aggiornare in tempo reale dashboard e frontend:

| Evento | Quando | Destinatari | Payload |
|--------|--------|-------------|---------|
| `order.paid` | Ordine passa a NEW | Tutti gli utenti tecnici | Order ID, Customer, Amount |
| `order.processing` | Ordine preso in carico | Utente assegnato (`managed_by`) | Order ID, Assigned User |
| `order.shipping` | Aggiornamenti spedizione | Utente assegnato | Order ID, Tracking Info |
| `order.delivered` | Ordine consegnato | Utente assegnato + Customer | Order ID, Delivery Date |
| `order.cancelled` | Ordine annullato | Utente assegnato (se presente) | Order ID, Cancellation Reason |

### Implementazione

- ✅ Connessione WebSocket persistente per users autenticati
- ✅ Subscription basata su ruoli e assegnazioni
- ✅ Reconnection automatica in caso di disconnessione
- ✅ Messaggi bufferizzati in caso di client offline

---

## 🌐 Integrazioni con Sistemi Esterni

### 💳 Integrazione Pagamenti

Il sistema supporta l'integrazione con provider di pagamento esterni (Stripe, PayPal, Nexi, etc.).

#### 🔹 Flusso Outbound (Backend → Payment Provider)

**Quando**: Il cliente conferma il carrello e inizia il pagamento

**Processo**:

1. Cliente chiama POST `/api/payments` con `orderId`
2. Backend chiama API del provider:
   ```http
   POST https://api.stripe.com/v1/checkout/sessions
   Content-Type: application/json
   Authorization: Bearer sk_test_...
   
   {
     "amount": 15000,
     "currency": "eur",
     "success_url": "https://quickstock.com/success",
     "cancel_url": "https://quickstock.com/cancel"
   }
   ```
3. Provider risponde con:
   ```json
   {
     "id": "cs_test_abc123",
     "url": "https://checkout.stripe.com/pay/cs_test_abc123"
   }
   ```
4. Backend salva `transaction_id` nell'ordine
5. Frontend reindirizza il cliente all'URL di pagamento

#### 🔹 Flusso Inbound (Payment Provider → Backend)

**Quando**: Il cliente completa il pagamento sul sito del provider

**Processo**:

1. Provider chiama webhook:
   ```http
   POST /api/payments/webhook
   Content-Type: application/json
   Stripe-Signature: t=1234567890,v1=abc123...
   
   {
     "type": "checkout.session.completed",
     "data": {
       "object": {
         "id": "cs_test_abc123",
         "payment_status": "paid",
         "amount_total": 15000
       }
     }
   }
   ```
2. Backend verifica la firma del webhook (sicurezza)
3. Se pagamento confermato (`paid`):
   - `payment_status = COMPLETED`
   - `customer_order.status = NEW`
   - Salva `payment_date`
4. Risponde con `200 OK`

#### 🔒 Sicurezza Webhook Pagamenti

```typescript
// Esempio per Stripe
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

app.post('/api/payments/webhook', 
  express.raw({type: 'application/json'}), 
  async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
      // Verifica firma webhook
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET!
      );
    } catch (err) {
      console.error(`Webhook signature verification failed:`, err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Elabora evento verificato
    await handlePaymentWebhook(event);
    res.json({received: true});
  }
);
```

**Misure di Sicurezza**:
- ✅ Verifica firma crittografica (HMAC SHA256)
- ✅ Verifica timestamp per prevenire replay attacks
- ✅ Webhook secret configurato nel provider
- ✅ HTTPS obbligatorio per endpoint webhook

---

### 📦 Integrazione Spedizioni

Il sistema supporta l'integrazione con corrieri (DHL, UPS, GLS, BRT, etc.).

#### 🔹 Flusso Outbound (Backend → Shipping Provider)

**Quando**: L'ordine passa a PROCESSING e viene creata la spedizione

**Processo**:

1. Operatore chiama POST `/api/orders/:id/ship`
2. Backend chiama API del corriere:
   ```http
   POST https://api.corriere.it/v1/shipments
   Content-Type: application/json
   Authorization: Bearer token_corriere
   
   {
     "reference": "ORD-12345",
     "recipient": {
       "name": "Mario Rossi",
       "address": "Via Roma 123",
       "city": "Milano",
       "postalCode": "20121",
       "country": "IT"
     },
     "parcel": {
       "weight": 2.5,
       "length": 30,
       "width": 20,
       "height": 15
     }
   }
   ```
3. Corriere risponde con:
   ```json
   {
     "shipment_id": "SHP987654321",
     "tracking_code": "TRK123456789",
     "carrier": "DHL",
     "label_url": "https://dhl.com/label/abc123.pdf"
   }
   ```
4. Backend salva tutto nella tabella `shipment`
5. Ordine passa a stato `SHIPPING`

#### 🔹 Flusso Inbound (Shipping Provider → Backend)

**Quando**: Il corriere aggiorna lo stato della spedizione

**Processo**:

1. Corriere chiama webhook:
   ```http
   POST /api/shipments/webhook
   Content-Type: application/json
   X-Carrier-Signature: abc123...
   X-Timestamp: 1637145600
   
   {
     "shipment_id": "SHP987654321",
     "status": "DELIVERED",
     "timestamp": "2025-11-21T10:45:00Z",
     "location": "Milano, IT"
   }
   ```
2. Backend verifica autenticità (signature + timestamp)
3. Aggiorna stato:
   - `shipment.status = DELIVERED`
   - `customer_order.status = DELIVERED`
4. Invia notifica WebSocket
5. Risponde con `200 OK`

#### 🔒 Sicurezza Webhook Spedizioni

```typescript
import crypto from 'crypto';

app.post('/api/shipments/webhook', async (req, res) => {
  // 1. Verifica IP whitelist
  const allowedIPs = process.env.CARRIER_IPS!.split(',');
  if (!allowedIPs.includes(req.ip)) {
    return res.status(403).json({error: 'IP not allowed'});
  }

  // 2. Verifica signature
  const receivedSignature = req.headers['x-carrier-signature'];
  const expectedSignature = crypto
    .createHmac('sha256', process.env.CARRIER_WEBHOOK_SECRET!)
    .update(JSON.stringify(req.body))
    .digest('hex');

  if (receivedSignature !== expectedSignature) {
    return res.status(401).json({error: 'Invalid signature'});
  }

  // 3. Verifica timestamp (max 5 minuti di differenza)
  const timestamp = parseInt(req.headers['x-timestamp'] as string);
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > 300) {
    return res.status(401).json({error: 'Request too old'});
  }

  // 4. Elabora webhook verificato
  await handleShipmentWebhook(req.body);
  res.json({received: true});
});
```

**Misure di Sicurezza**:
- ✅ IP whitelist dei server del corriere
- ✅ Verifica signature HMAC SHA256
- ✅ Verifica timestamp contro replay attacks
- ✅ Webhook secret condiviso con il corriere
- ✅ HTTPS obbligatorio

---

## 🛡️ Sicurezza e Best Practices

### 🔐 Autenticazione e Autorizzazione

#### Middleware Stack

```typescript
// Users (backoffice operators)
router.post('/admin-endpoint', 
  corsMiddleware,           // CORS per localhost
  domainRestriction,        // Solo localhost
  authenticateTokenUser,    // JWT validation
  controller.method
);

// Customers (clienti finali)
router.post('/customer-endpoint',
  authenticateTokenCustomer, // JWT validation
  controller.method
);
```

#### Rate Limiting

Il sistema implementa rate limiting differenziato:

| Endpoint Type | Limite | Finestra |
|---------------|--------|----------|
| **Autenticazione** (login) | 5 richieste | 15 minuti |
| **API Standard** | 100 richieste | 15 minuti |
| **Webhook Esterni** | Illimitato | – |

Configurazione in `src/middleware/rateLimiter.ts`.

### 🔄 Gestione Transazionalità

Tutte le operazioni critiche utilizzano transazioni database:

```typescript
const connection = await pool.getConnection();
await connection.beginTransaction();

try {
  // 1. Verifica disponibilità
  const stock = await checkAvailability(connection, productId);
  
  // 2. Riserva stock
  await updateReservedQuantity(connection, productId, quantity);
  
  // 3. Aggiorna ordine
  await updateOrderStatus(connection, orderId, 'RESERVED');
  
  await connection.commit();
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  connection.release();
}
```

### ⚡ Gestione Errori Standardizzata

Tutti gli endpoint seguono uno schema di risposta consistente:

```typescript
// Successo
{
  "success": true,
  "message": "Operazione completata",
  "data": { ... }
}

// Errore
{
  "success": false,
  "error": "PRODUCT_NOT_AVAILABLE",
  "message": "Il prodotto richiesto non è disponibile",
  "details": {
    "productCode": "PEN123",
    "requested": 5,
    "available": 2
  }
}
```

#### Codici Errore Standard

| Codice | HTTP Status | Descrizione |
|--------|-------------|-------------|
| `AUTHENTICATION_REQUIRED` | 401 | Token JWT mancante o invalido |
| `ACCESS_DENIED` | 403 | Risorsa non accessibile dall'utente |
| `RESOURCE_NOT_FOUND` | 404 | Ordine/Prodotto non trovato |
| `PRODUCT_NOT_AVAILABLE` | 409 | Stock insufficiente |
| `ORDER_NOT_MODIFIABLE` | 409 | Ordine in stato non modificabile |
| `INVALID_STATE_TRANSITION` | 400 | Transizione di stato non valida |
| `PAYMENT_FAILED` | 402 | Pagamento non riuscito |

### 🔄 Idempotenza

I webhook sono progettati per gestire chiamate duplicate:

```typescript
async function handlePaymentWebhook(event: PaymentEvent) {
  // Verifica se l'evento è già stato processato
  const existing = await findProcessedEvent(event.id);
  if (existing) {
    console.log(`Event ${event.id} already processed, skipping`);
    return;
  }

  // Processa l'evento
  await processPayment(event);
  
  // Marca come processato
  await markEventAsProcessed(event.id);
}
```

### 🕐 Timeout Management

#### Carrelli Abbandonati (CART)

🚧 **Feature futura**: Batch job per eliminare carrelli inattivi da più di X giorni.

#### Ordini Riservati Non Pagati (RESERVED)

🚧 **Feature futura**: Batch job per:
- Riportare ordini `RESERVED` a `CART` dopo timeout
- Liberare `reserved_quantity`
- Notificare il cliente

---

## 📞 Supporto e Riferimenti

Per ulteriori dettagli tecnici:

- **API Documentation**: [http://localhost:3000/api/docs](http://localhost:3000/api/docs)
- **Setup Guide**: [SETUP.md](./SETUP.md)
- **Main README**: [README.md](./README.md)

---

© 2025 QuickStock Solutions - Documentazione Tecnica
