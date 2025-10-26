const express = require('express');
const sql = require('mssql');

// SQL Server configuration
const config = {
  user: 'Artelco',
  password: 'Jor@2025$',
  server: '192.0.0.98',
  database: 'inSight_JWI_TEST',  // <--- Must include this
  options: {
    encrypt: false,
    enableArithAbort: true
  }
};


// Async function to connect to the database
const poolPromise = new sql.ConnectionPool(config)
  .connect()
  .then(pool => {
    console.log('Connected to SQL Server successfully!');
    return pool;
  })
  .catch(err => console.error('Database connection failed!', err));

const app = express();
app.use(express.json());

// Endpoint to get order status
app.get('/order/status', async (req, res) => {
  const { mobileNumber, ordID, venID } = req.query;
  
  if (!mobileNumber && !ordID && !venID) {
    return res.status(400).send('Please provide at least one identifier: mobileNumber, ordID, or venID.');
  }

  try {
    const pool = await poolPromise;
    let query = '';
    if (ordID) {
      query = `
        SELECT DISTINCT
          o.ordID, o.ordInfoField3, osl.ordlChangeDate,
          v.venID, v.venCompanyName,a.addPhone,
          ot.otpID, ot.otpCode, ot.otpDescription,
          s.sttID, s.sttName, s.sttDescription,
           CONVERT(VARCHAR, o.ordSchedShipDate, 23) AS ordSchedShipDate,  
        CONVERT(VARCHAR, o.ordCustRequestDate, 23) AS ordCustRequestDate 
        FROM Orders o
        JOIN VendorCustomer v ON o.venID = v.venID
        JOIN OrderTypes ot ON o.otpID = ot.otpID
        JOIN Address a ON a.venID = v.venID
        JOIN Status s ON o.sttID = s.sttID
        JOIN (
          SELECT ordID, MAX(ordlChangeDate) as LatestChange
          FROM OrderStatusLog
          GROUP BY ordID
        ) latest_osl ON o.ordID = latest_osl.ordID
        JOIN OrderStatusLog osl ON osl.ordID = latest_osl.ordID AND osl.ordlChangeDate = latest_osl.LatestChange
        WHERE o.ordID = @ordID`;
    } else if (venID) {
      query = `
        SELECT DISTINCT
          o.ordID, o.ordInfoField3, osl.ordlChangeDate,
          v.venID, v.venCompanyName,a.addPhone,
          ot.otpID, ot.otpCode, ot.otpDescription,
          s.sttID, s.sttName, s.sttDescription,
           CONVERT(VARCHAR, o.ordSchedShipDate, 23) AS ordSchedShipDate,  
   CONVERT(VARCHAR, o.ordCustRequestDate, 23) AS ordCustRequestDate 
        FROM Orders o
        JOIN VendorCustomer v ON o.venID = v.venID
        JOIN OrderTypes ot ON o.otpID = ot.otpID
        JOIN Address a ON a.venID = v.venID
        JOIN Status s ON o.sttID = s.sttID
        JOIN (
          SELECT ordID, MAX(ordlChangeDate) as LatestChange
          FROM OrderStatusLog
          GROUP BY ordID
        ) latest_osl ON o.ordID = latest_osl.ordID
        JOIN OrderStatusLog osl ON osl.ordID = latest_osl.ordID AND osl.ordlChangeDate = latest_osl.LatestChange
        WHERE o.venID = @venID`;
    } else if (mobileNumber) {
      query = `
        SELECT DISTINCT
          o.ordID, o.ordInfoField3, osl.ordlChangeDate,
          v.venID, v.venCompanyName,
          a.addPhone,
          ot.otpID, ot.otpCode, ot.otpDescription,
          s.sttID, s.sttName, s.sttDescription,
           CONVERT(VARCHAR, o.ordSchedShipDate, 23) AS ordSchedShipDate,  
    CONVERT(VARCHAR, o.ordCustRequestDate, 23) AS ordCustRequestDate 
        FROM Orders o
        JOIN VendorCustomer v ON o.venID = v.venID
        JOIN Address a ON o.venID = a.venID
        JOIN OrderTypes ot ON o.otpID = ot.otpID
        JOIN Status s ON o.sttID = s.sttID
        JOIN (
          SELECT ordID, MAX(ordlChangeDate) as LatestChange
          FROM OrderStatusLog
          GROUP BY ordID
        ) latest_osl ON o.ordID = latest_osl.ordID
        JOIN OrderStatusLog osl ON osl.ordID = latest_osl.ordID AND osl.ordlChangeDate = latest_osl.LatestChange
        WHERE a.addPhone = @mobileNumber`;
    }

    const request = new sql.Request(pool);
    if (mobileNumber) request.input('mobileNumber', sql.VarChar, mobileNumber);
    if (ordID) request.input('ordID', sql.Int, ordID);
    if (venID) request.input('venID', sql.Int, venID);

    const results = await request.query(query);
    if (results.recordset.length === 0) {
      return res.status(404).send('No orders found');
    }
    res.json(results.recordset);
  } catch (err) {
    res.status(500).send('Error in SQL query execution');
    console.error('SQL error', err);
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
