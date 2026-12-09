import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { customerAPI, getErrorMessage } from '../../lib/api';
import { Package, MapPin, DollarSign, Clock, AlertCircle, Crosshair } from 'lucide-react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const pickupPinIcon = L.divIcon({
  className: 'custom-pickup-pin',
  html: `<div style="width:24px;height:24px;border-radius:9999px;background:#0284c7;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

const MapClickHandler = ({
  onSelect,
}: {
  onSelect: (lat: number, lng: number) => void;
}) => {
  useMapEvents({
    click(e) {
      onSelect(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
};

const MapRecenter = ({ lat, lng }: { lat: number; lng: number }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom());
  }, [lat, lng, map]);
  return null;
};

const CreateErrand = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [locationHint, setLocationHint] = useState('');
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'general',
    pickup_location: '',
    pickup_lat: '',
    pickup_lng: '',
    destination_location: '',
    meeting_location: '',
    estimated_expenses: '0',
    initial_service_fee: '',
    urgency: 'normal',
    handover_required: false,
  });

  const categories = [
    'hospital_assistance',
    'government_logistics',
    'education',
    'document_collection',
    'shopping',
    'courier',
    'general',
  ];

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationHint('Browser geolocation is not supported. Click on the map or enter coordinates manually.');
      return;
    }

    setLocating(true);
    setLocationHint('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setFormData((prev) => ({
          ...prev,
          pickup_lat: String(lat),
          pickup_lng: String(lng),
        }));
        setLocationHint(`Pickup coordinates captured (${lat}, ${lng}).`);
        setLocating(false);
      },
      (geoError) => {
        setLocationHint(
          `Could not access GPS (${geoError.message}). Click on the map or enter coordinates manually.`
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setFormData((prev) =>
            prev.pickup_lat || prev.pickup_lng
              ? prev
              : {
                  ...prev,
                  pickup_lat: String(Number(position.coords.latitude.toFixed(6))),
                  pickup_lng: String(Number(position.coords.longitude.toFixed(6))),
                }
          );
        },
        () => {
          // User can click map or enter coordinates manually
        },
        { timeout: 5000 }
      );
    }
  }, []);

  const parsedLat = parseFloat(formData.pickup_lat);
  const parsedLng = parseFloat(formData.pickup_lng);
  const hasValidCoords =
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const mapCenter: [number, number] = hasValidCoords
    ? [parsedLat, parsedLng]
    : [12.9716, 77.5946];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.pickup_location.trim()) {
      setError('Pickup location address/landmark is required.');
      return;
    }

    if (!hasValidCoords) {
      setError(
        'Please select pickup coordinates using "Use My Current Location", clicking the map, or entering latitude & longitude.'
      );
      return;
    }

    const expenses = parseFloat(formData.estimated_expenses || '0');
    const serviceFee = parseFloat(formData.initial_service_fee);
    if (!Number.isFinite(expenses) || expenses < 0) {
      setError('Estimated expenses must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(serviceFee) || serviceFee < 1) {
      setError('Worker service fee must be at least ₹1.');
      return;
    }

    setLoading(true);

    try {
      await customerAPI.createErrand({
        title: formData.title,
        description: formData.description,
        category: formData.category,
        pickup_location: formData.pickup_location,
        pickup_lat: parsedLat,
        pickup_lng: parsedLng,
        destination_location: formData.destination_location || undefined,
        meeting_location: formData.meeting_location || undefined,
        estimated_expenses: expenses,
        initial_service_fee: serviceFee,
        urgency: formData.urgency,
        handover_required: formData.handover_required,
      });

      navigate('/customer/my-errands');
    } catch (err: any) {
      setError(getErrorMessage(err, 'Failed to create errand'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Create New Errand</h1>
        <p className="text-gray-600">Fill in the details and pin the pickup location for nearby runners</p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start space-x-2">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Information */}
        <div className="card">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center space-x-2">
            <Package className="w-6 h-6 text-primary-600" />
            <span>Basic Information</span>
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Title *
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="input"
                placeholder="e.g., Hospital Document Collection"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description *
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="input"
                rows={4}
                placeholder="Describe the errand in detail..."
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Category *
              </label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="input"
                required
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Location Details */}
        <div className="card">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <h2 className="text-xl font-bold text-gray-900 flex items-center space-x-2">
              <MapPin className="w-6 h-6 text-primary-600" />
              <span>Location Details</span>
            </h2>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className="btn btn-outline text-sm inline-flex items-center space-x-2"
            >
              <Crosshair className="w-4 h-4" />
              <span>{locating ? 'Locating...' : 'Use My Current Location'}</span>
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Pickup Location Address *
              </label>
              <input
                type="text"
                value={formData.pickup_location}
                onChange={(e) => setFormData({ ...formData, pickup_location: e.target.value })}
                className="input"
                placeholder="Where should the runner start? (e.g., Apollo Hospital, MG Road)"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Pin Pickup Coordinates * (Click anywhere on map or enter coordinates below)
              </label>
              <div className="h-64 w-full rounded-lg overflow-hidden border border-gray-300 z-0">
                <MapContainer
                  center={mapCenter}
                  zoom={13}
                  style={{ height: '100%', width: '100%' }}
                >
                  <TileLayer
                    attribution='&copy; OpenStreetMap contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapClickHandler
                    onSelect={(lat, lng) => {
                      setFormData((prev) => ({
                        ...prev,
                        pickup_lat: String(lat),
                        pickup_lng: String(lng),
                      }));
                      setLocationHint(`Pinned pickup coordinates: (${lat}, ${lng})`);
                    }}
                  />
                  {hasValidCoords && (
                    <>
                      <MapRecenter lat={parsedLat} lng={parsedLng} />
                      <Marker position={[parsedLat, parsedLng]} icon={pickupPinIcon} />
                    </>
                  )}
                </MapContainer>
              </div>
              {locationHint && (
                <p className="text-xs text-primary-700 mt-2">{locationHint}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Pickup Latitude *
                </label>
                <input
                  type="number"
                  step="any"
                  value={formData.pickup_lat}
                  onChange={(e) => setFormData({ ...formData, pickup_lat: e.target.value })}
                  className="input"
                  placeholder="e.g., 12.9716"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Pickup Longitude *
                </label>
                <input
                  type="number"
                  step="any"
                  value={formData.pickup_lng}
                  onChange={(e) => setFormData({ ...formData, pickup_lng: e.target.value })}
                  className="input"
                  placeholder="e.g., 77.5946"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Destination Location
              </label>
              <input
                type="text"
                value={formData.destination_location}
                onChange={(e) => setFormData({ ...formData, destination_location: e.target.value })}
                className="input"
                placeholder="Where should the runner go?"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Meeting/Handover Location
              </label>
              <input
                type="text"
                value={formData.meeting_location}
                onChange={(e) => setFormData({ ...formData, meeting_location: e.target.value })}
                className="input"
                placeholder="Where will you meet the runner?"
              />
            </div>
          </div>
        </div>

        {/* Pricing */}
        <div className="card">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center space-x-2">
            <DollarSign className="w-6 h-6 text-primary-600" />
            <span>Pricing</span>
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Estimated Expenses (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.estimated_expenses}
                onChange={(e) => setFormData({ ...formData, estimated_expenses: e.target.value })}
                className="input"
                placeholder="0.00"
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                Funds for purchases, fees, or other task-related expenses
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Worker Service Fee (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={formData.initial_service_fee}
                onChange={(e) => setFormData({ ...formData, initial_service_fee: e.target.value })}
                className="input"
                placeholder="100.00"
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                Payment to the runner for completing the errand
              </p>
            </div>

            {formData.initial_service_fee && (
              <div className="bg-primary-50 border border-primary-200 rounded-lg p-4">
                <h3 className="font-semibold text-gray-900 mb-2">Estimated Cost Summary</h3>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Estimated Expenses:</span>
                    <span className="font-medium">₹{parseFloat(formData.estimated_expenses || '0').toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Worker Service Fee:</span>
                    <span className="font-medium">₹{parseFloat(formData.initial_service_fee || '0').toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Platform Fee:</span>
                    <span className="font-medium">₹50.00</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-primary-300">
                    <span className="font-semibold">Estimated Total:</span>
                    <span className="font-bold text-primary-600">
                      ₹{(parseFloat(formData.estimated_expenses || '0') + parseFloat(formData.initial_service_fee || '0') + 50).toFixed(2)}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-blue-800 mt-3 bg-blue-50 border border-blue-200 rounded p-2">
                  Payment gateway is not yet integrated. Your errand will be published immediately to nearby verified runners under temporary no-payment mode.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Additional Options */}
        <div className="card">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center space-x-2">
            <Clock className="w-6 h-6 text-primary-600" />
            <span>Additional Options</span>
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Urgency *
              </label>
              <select
                value={formData.urgency}
                onChange={(e) => setFormData({ ...formData, urgency: e.target.value })}
                className="input"
                required
              >
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                id="handover"
                checked={formData.handover_required}
                onChange={(e) => setFormData({ ...formData, handover_required: e.target.checked })}
                className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              />
              <label htmlFor="handover" className="ml-2 text-sm text-gray-700">
                Physical handover required (documents/items to be returned)
              </label>
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex space-x-4">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="btn btn-secondary flex-1"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary flex-1"
          >
            {loading ? 'Posting Errand...' : 'Post Errand'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateErrand;
