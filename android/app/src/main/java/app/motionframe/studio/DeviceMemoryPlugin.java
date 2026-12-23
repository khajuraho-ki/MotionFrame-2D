package app.motionframe.studio;

import android.app.ActivityManager;
import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DeviceMemory")
public class DeviceMemoryPlugin extends Plugin {
    @PluginMethod
    public void getTotalRamGb(PluginCall call) {
        ActivityManager activityManager =
            (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo memoryInfo = new ActivityManager.MemoryInfo();
        activityManager.getMemoryInfo(memoryInfo);
        JSObject result = new JSObject();
        result.put("totalRamGb", memoryInfo.totalMem / (1024.0 * 1024.0 * 1024.0));
        call.resolve(result);
    }
}
